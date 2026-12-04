INSERT INTO inventory_items(code,name,subtitle,description,category,rarity,image_url,sort_order,is_active)
VALUES
  ('LEGION_ECLIPSE_SOLO_TICKET','흑식 천문대 개인 입장권','ECLIPSED OBSERVATORY','기존 군단토벌 정산에서 0.1% 확률로 획득합니다. 흑식 천문대 개인 전투 시작 시 1장을 사용합니다.','ENTRY_TICKET','EPIC','assets/ui/legion-regions-v1/eclipse-observatory/solo-pass.webp',166720,1),
  ('LEGION_ECLIPSE_PARTY_TICKET','흑식 천문대 파티 입장권','ECLIPSED OBSERVATORY','기존 군단토벌 정산에서 0.1% 확률로 획득합니다. 2인 파티의 전장 로딩이 끝나면 개설자의 입장권 1장을 사용합니다.','ENTRY_TICKET','EPIC','assets/ui/legion-regions-v1/eclipse-observatory/party-pass.webp',166721,1)
ON CONFLICT(code) DO NOTHING;
