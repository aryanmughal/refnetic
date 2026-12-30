let seed=1729;
function uniform(a,b){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return a+(b-a)*seed/4294967296;
}
const cases=Array.from({length:500},()=>({mass:uniform(.15,.95),mu:uniform(.2,.9),
  cap:Math.round(uniform(3,12)*4)/4,pull:uniform(0,4)}));
module.exports={cases,uniform};
