// the whole main story, from the first word to the lanterns
window.STORY=async()=>{const R={},F=G.folk.by,S=()=>G.S,n=G.sites.by;S().stage=0;S().quests={};
R.chiyo=[(await TALK(F.chiyo)).length,S().stage];
await TALK(F.sayo);R.sayo1=S().quests.paper;S().pick.w=5;await TALK(F.sayo);R.sayo2=S().quests.paper;
const b=await TALK(F.bunta,{},90);await until(()=>!G.inScene&&!G.ui.talking(),40);for(let i=0;i<6&&G.ui.talking();i++){await T.pick(0);await T.play(.6,1/30)}R.bunta=[b.length,S().quests.wood];
R.pray=(await GO(n.pray,40)).length;R.flame=S().quests.flame;await until(()=>!G.inScene,15);
R.bell=(await GO(n.bell,40)).length;R.bell2=[S().quests.bell,S().stage];await until(()=>!G.inScene,15);
await TALK(F.chiyo);R.stage3=S().stage;R.goal=G.quest.goal()?.text;const q=await NIGHT('n4');R.end=S().stage;R.cape=S().got.lantern;R.err=window.ERR;return R};
