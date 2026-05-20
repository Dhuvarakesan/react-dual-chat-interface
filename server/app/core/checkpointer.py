import asyncio

from langgraph.checkpoint.postgres import PostgresSaver
from psycopg import Connection


class AsyncCompatPostgresSaver(PostgresSaver):
    async def aget_tuple(self, config):
        return await asyncio.to_thread(self.get_tuple, config)

    async def aget(self, config):
        return await asyncio.to_thread(self.get, config)

    async def alist(self, config, *, filter=None, before=None, limit=None):
        items = await asyncio.to_thread(lambda: list(self.list(config, filter=filter, before=before, limit=limit)))
        for item in items:
            yield item

    async def aput(self, config, checkpoint, metadata=None, new_versions=None):
        return await asyncio.to_thread(self.put, config, checkpoint, metadata, new_versions)

    async def aput_tuple(self, tup):
        return await asyncio.to_thread(self.put_tuple, tup)

    async def aput_writes(self, config, writes, task_id, task_path=""):
        return await asyncio.to_thread(self.put_writes, config, writes, task_id, task_path)

    async def adelete_thread(self, thread_id: str):
        return await asyncio.to_thread(self.delete_thread, thread_id)


def create_checkpointer(database_url: str) -> AsyncCompatPostgresSaver:
    psycopg_url = database_url.replace("postgresql+psycopg://", "postgresql://", 1)
    connection = Connection.connect(psycopg_url, autocommit=True)
    return AsyncCompatPostgresSaver(connection)
