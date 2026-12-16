// NINTHBELL verifier — counts and loss maths, from the same campaign.js the game loads.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../game/campaign.js', import.meta.url), 'utf8');
const sandbox = {}; vm.createContext(sandbox); vm.runInContext(src, sandbox);
const NB = sandbox.NINTHBELL, T = NB.totals();
let fails = 0;
const ok = (name, cond, extra='') => { console.log((cond?'PASS':'FAIL')+' '+name+(extra?' — '+extra:'')); if(!cond) fails++; };
console.log('TOTALS', JSON.stringify(T));
ok('14 towers', T.towers===14); ok('72 wardens', T.guards===72, String(T.guards));
ok('7 kinds', T.kinds===7); ok('6 tools', T.tools===6); ok('42 stars', T.stars===42);
ok('silver counted', T.silver>8000, '$'+T.silver);
ok('gravel louder than boards louder than stone',
  NB.noiseRadius('gravel','walk')>NB.noiseRadius('boards','walk') && NB.noiseRadius('boards','walk')>NB.noiseRadius('stone','walk'),
  [NB.noiseRadius('gravel','walk'),NB.noiseRadius('boards','walk'),NB.noiseRadius('stone','walk')].join('/'));
ok('sneak halves, run multiplies', NB.noiseRadius('boards','sneak')<NB.noiseRadius('boards','walk') && NB.noiseRadius('boards','run')>NB.noiseRadius('boards','walk'));
ok('felt drops a class', NB.noiseRadius('gravel','walk',true)===NB.noiseRadius('boards','walk'));
ok('toll masks, silence does not', NB.tollPhase(1,12,false).masked && !NB.tollPhase(8,12,false).masked);
ok('cut rope ends tolls', !NB.tollPhase(1,12,true,0).masked && NB.tollPhase(1,12,true,2).masked);
ok('masked step never heard', !NB.hearsStep('tuner',10,300,true,true,'gravel','run'));
ok('gravel run heard by listener', NB.hearsStep('listener',120,NB.noiseRadius('gravel','run'),false,true,'gravel','run'));
ok('stone sneak unheard at 80px', !NB.hearsStep('listener',80,NB.noiseRadius('stone','sneak'),false,true,'stone','sneak'));
ok('Anselm feels running feet across his floor', NB.hearsStep('anselm',600,NB.noiseRadius('boards','run'),false,true,'boards','run'));
ok('Anselm does not feel stone sneak', !NB.hearsStep('anselm',600,NB.noiseRadius('stone','sneak'),false,true,'stone','sneak'));
const cut = NB.cutRope({}); ok('cut rope +$120, no tolls, hunt', cut.gain===120 && cut.tollsLeft===0 && cut.guardsHunt && cut.noiseBurst>0);
const cutSand = NB.cutRope({sandbag:true,muffle:true}); ok('sandbag+muffle: 2 tolls, silent cut', cutSand.tollsLeft===2 && cutSand.noiseBurst===0);
const ft = NB.falseToll({hasTuner:true}); ok('false toll masks, keeper comes, tuner hunts, heat+8', ft.maskedNow && ft.keeperInvestigates && ft.tunerHunts && ft.heatDelta===8);
const blind = NB.exitOutcome({seen:true,maxSuspicion:0.2,carried:450});
ok('blind exit caught drops $450', blind.caught && blind.dropped===450 && blind.banked===0);
const hunted = NB.exitOutcome({seen:false,maxSuspicion:0.9,carried:450});
ok('hunted exit caught', hunted.caught && hunted.dropped===450);
const clean = NB.exitOutcome({seen:false,maxSuspicion:0.3,carried:570});
ok('unseen exit banks $570', !clean.caught && clean.banked===570);
ok('purse cannot overspend', !NB.buyTool(50,'fork',{}).ok && NB.buyTool(50,'fork',{}).purse===50);
ok('buy deducts exact price', NB.buyTool(100,'felt',{}).purse===60);
ok('no double-buy', !NB.buyTool(500,'felt',{felt:true}).ok);
// 60s stability: toll phase + hearing sweep never NaN/throws
let stable = true;
for (let t=0;t<60;t+=0.1) for (const tw of NB.CAMPAIGN) {
  const ph = NB.tollPhase(t, tw.tollCycle, t>30, 0);
  if (typeof ph.masked!=='boolean' || Number.isNaN(ph.frac)) stable=false;
}
ok('60s sim stable', stable);
console.log(fails? fails+' FAILURES':'ALL CHECKS PASS');
process.exit(fails?1:0);
