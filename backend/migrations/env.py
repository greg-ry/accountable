from alembic import context
from sqlalchemy import create_engine, func, pool, select

# Any fixed number, the same in every process that migrates this database.
MIGRATION_LOCK = 4_207_002

engine = create_engine(
    context.config.attributes["database_url"], poolclass=pool.NullPool
)

with engine.connect() as connection:
    context.configure(connection=connection)
    with context.begin_transaction():
        # Held until the commit, so a second process waits and then finds it done.
        if connection.dialect.name == "postgresql":
            connection.execute(select(func.pg_advisory_xact_lock(MIGRATION_LOCK)))
        context.run_migrations()
