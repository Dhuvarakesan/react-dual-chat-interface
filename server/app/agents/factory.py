from __future__ import annotations

from typing import cast

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.prebuilt import create_react_agent

from app.agents.state import AgentState
from app.agents.tools import TOOLS
from app.core.logging import get_logger


LOGGER = get_logger("app.agents.graph")


class MultiAgentGraph:
    def __init__(self, model: BaseChatModel, checkpointer: BaseCheckpointSaver | None = None) -> None:
        self.model = model
        self.checkpointer = checkpointer
        self.math_agent = create_react_agent(model=self.model, tools=TOOLS)
        self.graph = self._build_graph().compile(checkpointer=self.checkpointer)

    def _build_graph(self) -> StateGraph:
        builder = StateGraph(AgentState)
        builder.add_node("supervisor", self.supervisor_node)
        builder.add_node("math_agent", self.math_node)
        builder.add_node("general_agent", self.general_node)
        builder.add_edge(START, "supervisor")
        builder.add_conditional_edges(
            "supervisor",
            self.route_node,
            {"math_agent": "math_agent", "general_agent": "general_agent", END: END},
        )
        builder.add_edge("math_agent", END)
        builder.add_edge("general_agent", END)
        return builder

    def supervisor_node(self, state: AgentState) -> AgentState:
        # Only skip classification if confirmation_status is explicitly set to confirmed/corrected
        # AND requires_confirmation is not explicitly reset to None (indicating a new question)
        confirmation_status = state.get("confirmation_status")
        requires_conf = state.get("requires_confirmation")
        
        # If requires_confirmation is explicitly None, this is a new question - always classify
        if requires_conf is None:
            pass  # Fall through to classification
        elif confirmation_status in {"confirmed", "corrected"}:
            route = state.get("route", "general")
            LOGGER.info("supervisor received confirmed route", extra={"route": route})
            return {
                "route": route,
                "selected_agent": route,
                "requires_confirmation": False,
            }

        messages = state.get("messages", [])
        last_user_message = ""
        for message in reversed(messages):
            if isinstance(message, HumanMessage):
                last_user_message = message.content
                break

        response = self.model.invoke(
            [
                SystemMessage(content="Classify the request as 'math' or 'general'. Reply with one word only."),
                HumanMessage(content=last_user_message),
            ]
        )
        route = "math" if "math" in response.content.lower() else "general"
        LOGGER.info("supervisor routed request", extra={"route": route, "question_preview": last_user_message[:120]})
        return {
            "route": route,
            "selected_agent": route,
            "requires_confirmation": True,
            "confirmation_status": "pending",
        }

    def route_node(self, state: AgentState) -> str:
        if state.get("requires_confirmation"):
            return END
        return "math_agent" if state.get("route") == "math" else "general_agent"

    def math_node(self, state: AgentState) -> AgentState:
        response = self.math_agent.invoke(
            {
                "messages": [
                    SystemMessage(content="You are a precise math assistant. Use tools when needed and provide concise final answers."),
                    *state.get("messages", []),
                ]
            }
        )
        answer = response["messages"][-1].content
        LOGGER.info("math agent completed", extra={"answer_preview": answer[:120]})
        return {"messages": [AIMessage(content=answer)], "selected_agent": "math"}

    def general_node(self, state: AgentState) -> AgentState:
        response = self.model.invoke(
            [
                SystemMessage(content="You are a helpful multi-agent assistant. Use conversation context and answer clearly."),
                *state.get("messages", []),
            ]
        )
        LOGGER.info("general agent completed", extra={"answer_preview": response.content[:120]})
        return {"messages": [AIMessage(content=response.content)], "selected_agent": "general"}

    async def ainvoke(self, state: AgentState | list, thread_id: str) -> dict:
        normalized_state = cast(AgentState, state if isinstance(state, dict) else {"messages": state})
        return await self.graph.ainvoke(normalized_state, config={"configurable": {"thread_id": thread_id}})
