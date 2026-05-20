from typing import Literal, TypedDict

from langgraph.graph import add_messages
from typing_extensions import Annotated


class AgentState(TypedDict, total=False):
    messages: Annotated[list, add_messages]
    route: Literal["math", "general"]
    selected_agent: str
    requires_confirmation: bool
    confirmation_status: Literal["pending", "confirmed", "corrected"]
