begin;

create schema oms_import;
revoke all on schema oms_import from public, anon, authenticated;

-- Keep the source document ID and Firestore value types for reconciliation.
-- This table is private to migration operators and is never an application API.
create table oms_import.firestore_documents (
  collection text not null check (collection in (
    'products', 'customers', 'orders', 'expenses', 'suppliers', 'drivers',
    'deliveries', 'users', 'purchase_orders', 'notifications', 'invoice_shares',
    'requests', 'store_visitors', 'store_visitor_stats', 'repairs', 'quotations',
    'contracts', 'store_config', 'promotions', 'coupons', 'bundles', 'store_pages',
    'audit_logs'
  )),
  document_id text not null check (length(document_id) > 0),
  fields jsonb not null check (jsonb_typeof(fields) = 'object'),
  source_updated_at timestamptz not null,
  imported_at timestamptz not null default now(),
  primary key (collection, document_id)
);

alter table oms_import.firestore_documents enable row level security;
revoke all on oms_import.firestore_documents from public, anon, authenticated;

commit;
