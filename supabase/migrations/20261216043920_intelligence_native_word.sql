-- Keep the existing image limit. One private DOCX package may be up to 10 MiB before base64.
alter table inteligence.layout_assets
 add constraint layout_assets_supported_pages check(
  jsonb_typeof(pages)='array' and jsonb_array_length(pages) between 1 and 16 and
  (octet_length(pages::text)<=1840000 or
   (jsonb_array_length(pages)=1 and left(pages->>0,5)='UEsDB' and octet_length(pages::text)<=13981024))
 );
alter table inteligence.layout_assets drop constraint layout_assets_pages_check;
