import test from "node:test";
import assert from "node:assert/strict";
import {matchesSummonToken} from "../scripts/jjk5e-summon-engine.mjs";
test("Only the registered token can change the lifecycle of an Abyss summon",()=>{
 const entry={id:"a",tokenUuid:"Scene.s.Token.t",summonerUuid:"Actor.caster"};
 const token={uuid:entry.tokenUuid,flags:{jjk5e:{summon:{id:"a",summonerUuid:entry.summonerUuid},abyssAltered:"ChatMessage.x"}}};
 assert.ok(matchesSummonToken(entry,token,entry.summonerUuid));
 assert.equal(matchesSummonToken(entry,{...token,uuid:"Scene.s.Token.copy"},entry.summonerUuid),false);
 assert.equal(matchesSummonToken(entry,token,"Actor.other"),false);
 assert.equal(matchesSummonToken(null,token,entry.summonerUuid),false);
});