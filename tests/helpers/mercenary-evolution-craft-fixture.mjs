import {equipmentFixture} from './workshop-equipment-fixture.mjs';
import {ensureCraftAccounting,saveMercenaryCraft,decorateMercenaryCraft} from '../../functions/_mercenary_craft.js';
import {ensureMercenaryLevelSchema} from '../../functions/_mercenary_level_policy.js';
import {EVOLUTION_CRAFT as C,EVOLUTION_RECIPES,evolutionCraftDraft} from '../../shared/mercenary-evolution-craft-v1.mjs';
import {executeEvolutionCraft,evolutionCraftAccountState} from '../../functions/_workshop_evolution.js';
const king=EVOLUTION_RECIPES[1];
export const user={id:2,role:'OWNER'};
export const raw=r=>({code:r.recipeCode,category:'MERCENARY_CRAFT',outputType:'MERCENARY',outputRef:r.code,
  outputQuantity:1,paymentMode:'BOTH',craftRevision:0,...evolutionCraftDraft(),isActive:true,isPublic:true});

export async function evolutionFixture(t,postgres=false,{register=true}={}){
  const f=await equipmentFixture(t,postgres);
  await ensureCraftAccounting(f.env);
  await ensureMercenaryLevelSchema(f.env);
  const schema=sql=>postgres?f.pg.exec(sql):f.p(sql).run();
  await schema('CREATE TABLE user_mercenary_loadout_v1(user_id BIGINT PRIMARY KEY,mercenary_code TEXT,revision INTEGER DEFAULT 0,updated_at TEXT)');
  await schema('ALTER TABLE inventory_items ADD COLUMN updated_at TEXT');
  await f.p("INSERT INTO inventory_items(code,name,category,is_active) VALUES(?,'아르덴 에너지','MATERIAL',1)",C.energyCode).run();
  await f.p("INSERT INTO users(id,nickname,role) VALUES(2,'제작 검수','OWNER')").run();
  const ids={};
  for(const r of EVOLUTION_RECIPES){
    if(register)ids[r.code]=await saveMercenaryCraft(f.env,user,raw(r));
    for(const uid of r===king?[2,8]:[2]){
      await f.p("INSERT INTO user_mercenary_cards_v1 VALUES(?,?,3,2,'2026-01-01','2026-02-01')",uid,r.inputCode).run();
      await f.p("INSERT INTO user_mercenary_levels_v1(user_id,mercenary_code,level,experience,breakthrough_mask,revision,updated_at) VALUES(?,?,20,0,15,22,'2026-02-01')",uid,r.inputCode).run();
    }
  }
  const fund=async(uid=2)=>{
    await f.p('UPDATE users SET coin=? WHERE id=?',C.coinCost+17,uid).run();
    for(const [code,qty] of [[C.energyCode,C.energyQuantity],['MASTER_STAR',C.masterStarCost]]){
      await f.p('INSERT INTO cnine_user_inventory(user_id,item_code,quantity,unseen_quantity) VALUES(?,?,?,?) ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=excluded.quantity,unseen_quantity=excluded.unseen_quantity',uid,code,qty+3,qty+3).run();
    }
  };
  await fund();await fund(8);
  let time=C.opensAt;
  const craft=(r,id,randomInt=()=>9999,uid=2,extra={})=>f.deps.withUserMutationLock(f.env,uid,'workshop/evolution-craft',()=>
    executeEvolutionCraft(f.env,{id:uid},{recipeId:ids[r.code],requestId:'qa-evolution-craft-'+id,...extra},{now:()=>time,randomInt}));
  const account=async(uid=2)=>evolutionCraftAccountState(f.env,{id:uid},await decorateMercenaryCraft(f.env,[]));
  const growth=async(code,uid=2)=>f.p('SELECT level,experience,breakthrough_mask,revision FROM user_mercenary_levels_v1 WHERE user_id=? AND mercenary_code=?',uid,code).first();
  const cards=async(code,uid=2)=>Number((await f.p('SELECT total_copies FROM user_mercenary_cards_v1 WHERE user_id=? AND mercenary_code=?',uid,code).first())?.total_copies||0);
  return {...f,ids,craft,account,growth,cards,fund,time:value=>{time=value;}};
}
