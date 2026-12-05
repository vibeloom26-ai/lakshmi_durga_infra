# Database design

TiDB is accessed through SQLAlchemy using the MySQL/PyMySQL dialect. IDs are UUID strings, timestamps are application-managed UTC values, and flexible editorial fields use JSON, which TiDB supports. Monetary quotation values are stored as strings in this foundation; production quotation calculations must use Decimal fields and server-side validation before any workflow is enabled.
