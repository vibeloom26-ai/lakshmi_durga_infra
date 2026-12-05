"""add hashed-password and server-side session storage"""
from alembic import op
import sqlalchemy as sa

revision = "0002_admin_auth"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("users", sa.Column("password_hash", sa.String(255), nullable=False))
    op.create_table("admin_sessions", sa.Column("id", sa.String(36), primary_key=True), sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False, unique=True), sa.Column("expires_at", sa.DateTime(), nullable=False), sa.Column("revoked_at", sa.DateTime(), nullable=True), sa.Column("created_at", sa.DateTime(), nullable=False), sa.Column("updated_at", sa.DateTime(), nullable=False))
def downgrade():
    op.drop_table("admin_sessions")
    op.drop_column("users", "password_hash")
