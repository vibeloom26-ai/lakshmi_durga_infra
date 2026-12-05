# ERD

`User → Project`, `ServiceCategory → Service`, `ProjectCategory → Project`, `User → MediaAsset`, `GalleryAlbum → GalleryItem → MediaAsset`, `Enquiry → Lead → Appointment`, `Project → Quotation → QuotationItem`, and `User → AuditLog`.

Optional foreign keys reflect incomplete business requirements and allow staged data capture. Deletion rules are intentionally deferred until retention and ownership policies are approved.
