// Costruisce Il Mio Bar 1.6.0 (italiano + inglese) a partire dalla 1.5.1 e dalla ricetta
function buildBar(orig,R){
  // inglese: sostituzioni dei testi (posizioni sul file originale) poi adattamenti
  const ops=R.ops.slice().sort((a,b)=>a[0]-b[0]);let en='',last=0;
  for(const [s,e,v] of ops){en+=orig.slice(last,s)+v;last=e}en+=orig.slice(last);
  for(const [a,b] of R.patch){if(!en.includes(a))throw new Error('patch: '+a.slice(0,50));en=en.split(a).join(b)}
  let it=orig;for(const [a,b] of R.it_repl){if(!it.includes(a))throw new Error('it: '+a.slice(0,50));it=it.split(a).join(b)}
  const js=h=>{const a=h.indexOf('<script>')+8,b=h.lastIndexOf('</script>');return [h.slice(0,a-8),h.slice(a,b),h.slice(b+9)]};
  const [head,itjs,tail]=js(it),[,enjs]=js(en);
  const build=(xi,xe)=>head+'<script type="text/plain" id="game-it">'+itjs+R.BLOCK_IT+xi+'</script>'+'<script type="text/plain" id="game-en">'+enjs+R.BLOCK_EN+xe+'</script>'+R.LOADER+tail;
  const full=build('','');
  const demo=build(R.DEMO_IT,R.DEMO_EN).split('<title>Il Mio Bar - Versione 1.6.0</title>').join('<title>Il Mio Bar - Demo gratuita</title>');
  return {full,demo};
}
if(typeof module!=='undefined')module.exports=buildBar;
