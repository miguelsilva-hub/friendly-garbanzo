// Pesquisa de leads da FILTRUM: Google Maps (nome, nota, avaliações, telefone, site, endereço)
// + Biblioteca de Anúncios da Meta (anúncios ativos e data de início).
// Perfil buscado: quem NÃO anuncia e tem presença fraca (nota baixa, poucas avaliações, perfil do Google sem dono, sem site).
// Quem aparece como Patrocinado no Maps ou tem anúncio ativo na Meta sai com descartar=true.
// Uso: node pesquisar.js --cidade "São Luís - MA" --segmentos "academia,odontologia" --por-segmento 8 --saida /caminho/candidatos.json
const {chromium}=require('playwright');const fs=require('fs');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const cidade=arg('cidade','São Luís - MA');
const segmentos=(arg('segmentos','')||'academia,clínica odontológica,clínica de estética,barbearia,estética automotiva,escola de idiomas,pet shop veterinária,imobiliária').split(',').map(s=>s.trim()).filter(Boolean);
const porSeg=+arg('por-segmento',8);const saida=arg('saida','candidatos.json');const pularAds=process.argv.includes('--sem-anuncios');
// redes e franquias nacionais ficam de fora (decisão é da matriz, não do dono local)
const FRANQUIA=/smart ?fit|selfit|skyfit|bluefit|odontoclinic|oral sin|sorridents|odontocompany|wizard|ccaa|fisk|cna\b|number one|yázigi|yazigi|pague menos|petz|cobasi|barbearia vip|espaçolaser|depilação|mais laser|sóbrancelhas|o boticário|hospital municipal/i;
const norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const curto=n=>n.split(/\||:| - /)[0].replace(/s[aã]o lu[ií]s|slz/ig,'').trim();
const GENERICAS=/clinica|estetica|automotiva|barbearia|academia|odonto|odontologia|odontologica|veterinaria|imobiliaria|idiomas|hospital|centro|studio|saude|beleza|fitness|consultorio/;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({locale:'pt-BR',viewport:{width:1300,height:900}});const p=await ctx.newPage();
  const vistos=new Set(),out=[];
  for(const seg of segmentos){
    const q=`${seg} ${cidade}`;
    try{
      await p.goto('https://www.google.com/maps/search/'+encodeURIComponent(q)+'?hl=pt-BR',{waitUntil:'domcontentloaded',timeout:45000});
      const c=await p.$('button:has-text("Aceitar tudo"), button:has-text("Accept all")');if(c)await c.click().catch(()=>{});
      await p.waitForSelector('div[role="feed"]',{timeout:20000});
      for(let i=0;i<8;i++){await p.evaluate(()=>document.querySelector('div[role="feed"]')?.scrollBy(0,3000));await sleep(1500)}
      const itens=await p.evaluate(()=>[...document.querySelectorAll('div[role="feed"] a[href*="/maps/place/"]')].map(a=>{const card=a.closest('div[jsaction]')?.parentElement||a.parentElement;return{nome:a.getAttribute('aria-label'),url:a.href.split('?')[0],texto:(card?card.innerText:'').replace(/\n+/g,' | ')}}));
      // o Maps ordena por relevância e põe os mais fortes no topo: ler a lista inteira e puxar pra frente quem tem presença fraca
      const cand=[];
      for(const it of itens){
        if(!it.nome||vistos.has(it.url)||FRANQUIA.test(it.nome)||/Patrocinado/i.test(it.texto))continue;
        vistos.add(it.url);
        const m=it.texto.match(/(\d,\d)\s*\(([\d.]+)\)/);const nota=m?parseFloat(m[1].replace(',','.')):null,av=m?parseInt(m[2].replace(/\./g,'')):null;
        const fraco=(nota==null?3:nota<4?3:nota<4.5?2:0)+(av!=null&&av<30?2:0);
        cand.push({fraco,o:{segmento:seg,nome:it.nome,url:it.url,nota:m?m[1]:'',avaliacoes:av,patrocinadoNoMaps:false}});
      }
      cand.sort((a,b)=>b.fraco-a.fraco);const n=Math.min(porSeg,cand.length);cand.slice(0,n).forEach(c=>out.push(c.o));
      console.error(`[maps] ${q}: ${n}`);
    }catch(e){console.error('[maps] erro',q,e.message.slice(0,90))}
  }
  for(const o of out){
    try{
      await p.goto(o.url+'?hl=pt-BR',{waitUntil:'domcontentloaded',timeout:40000});await p.waitForSelector('h1',{timeout:15000});await sleep(1300);
      Object.assign(o,await p.evaluate(()=>{const q=s=>document.querySelector(s);return{
        site:q('a[data-item-id="authority"]')?.href||'',
        telefone:(q('button[data-item-id^="phone"]')?.getAttribute('aria-label')||'').replace(/^Telefone:\s*/,''),
        categoria:q('button.DkEaL')?.innerText||'',
        endereco:(q('button[data-item-id="address"]')?.getAttribute('aria-label')||'').replace(/^Endereço:\s*/,''),
        avalTxt:q('div.F7nice')?.innerText||'',
        avalAria:[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).find(a=>/\d[\d.]*\s+(avaliações|avaliação|comentários)/.test(a))||'',
        respostasDoDono:(document.body.innerText.match(/Resposta do proprietário/g)||[]).length,
        perfilSemDono:/Reivindicar (esta|este) (empresa|neg[oó]cio)|Claim this business/i.test(document.body.innerText)}}));
      {const m=(o.avalTxt||'').match(/(\d,\d)/);if(m&&!o.nota)o.nota=m[1];
       const r=(o.avalTxt.match(/\(([\d.]+)\)/)||[])[1]||(o.avalAria.match(/([\d.]+)\s+(avalia|coment)/)||[])[1];
       if(r&&o.avaliacoes==null)o.avaliacoes=parseInt(r.replace(/\./g,''));delete o.avalTxt;delete o.avalAria}
      o.nomeComPalavraChave=/\|| em s[aã]o| - (cl[ií]nica|est[eé]tica|veterin|pet|academia|barbearia)/i.test(o.nome);
      console.error('[ficha]',o.nome.slice(0,40));
    }catch(e){console.error('[ficha] erro',o.nome,e.message.slice(0,80))}
  }
  if(!pularAds){
    let vazios=0;
    for(const o of out){
      const chave=curto(o.nome);o.chaveBusca=chave;
      o.provaAnuncios='https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&search_type=keyword_unordered&q='+encodeURIComponent(chave);
      try{
        await p.goto(o.provaAnuncios+'&media_type=all',{waitUntil:'domcontentloaded',timeout:45000});await sleep(8000);
        const t=await p.evaluate(()=>document.body.innerText);
        const blocos=t.split('Identificação da biblioteca:').slice(1);
        const handle=((o.site||'').match(/instagram\.com\/([A-Za-z0-9_.]+)/)||[])[1]?.toLowerCase()||'';
        const toks=norm(chave).split(/\s+/).filter(w=>w.length>3&&!GENERICAS.test(w));
        const ads=blocos.map(bk=>({inicio:(bk.match(/Veiculação iniciada em ([^\n]+)/)||[])[1]||'',anunciante:((bk.split('Ver detalhes do anúncio')[1]||'').split('\n').map(s=>s.trim()).filter(Boolean)[0]||''),trecho:bk.replace(/\n+/g,' ').slice(0,300)}))
          .filter(a=>{const n=norm(a.anunciante);return(handle&&n.replace(/[^a-z0-9]/g,'').includes(handle.replace(/[^a-z0-9]/g,'')))||(toks.length>0&&toks.every(w=>n.includes(w)))});
        o.anuncios=ads;o.anunciosStatus=blocos.length||/Nenhum resultado|No results|0 resultados/i.test(t)?'ok':'incerto';
        if(!blocos.length)vazios++;
        console.error('[anúncios]',chave,ads.length);
      }catch(e){o.anuncios=null;o.anunciosStatus='erro'}
    }
    if(vazios===out.length&&out.length>3)console.error('[aviso] A Biblioteca devolveu vazio pra todos: provável limite da Meta. Trate "sem anúncio" como NÃO CONFIRMADO.');
  }
  // sinais de presença fraca e pontuação (maior = mais perto do cliente que a FILTRUM procura)
  for(const o of out){const s=[];let pts=0;const nota=o.nota?parseFloat(o.nota.replace(',','.')):null,site=o.site||'';
    if(!site){s.push('Sem site');pts+=3}else if(/instagram\.com|wa\.me|whatsapp|linktr\.ee|facebook\.com/i.test(site)){s.push('Sem site próprio');pts+=2}
    if(o.perfilSemDono){s.push('Perfil do Google sem dono');pts+=3}
    if(nota==null){s.push('Sem avaliações no Google');pts+=2}else if(nota<4){s.push('Nota '+o.nota+' no Google');pts+=3}else if(nota<4.5){s.push('Nota '+o.nota+' no Google');pts+=2}else if(nota<4.7)pts+=1;
    if(o.avaliacoes!=null&&o.avaliacoes<30){s.push(o.avaliacoes+(o.avaliacoes===1?' avaliação':' avaliações')+' no Google');pts+=2}
    if(o.nomeComPalavraChave){s.push('Nome com palavra-chave');pts+=1}
    o.sinais=s;o.pontuacao=pts;
    const anuncia=(o.anuncios||[]).length>0;o.descartar=anuncia;o.motivoDescarte=anuncia?'Anúncio ativo na Meta':'';
    o.anunciosConfirmado=o.anunciosStatus==='ok';}
  out.sort((a,b)=>(a.descartar-b.descartar)||(b.pontuacao-a.pontuacao));
  fs.writeFileSync(saida,JSON.stringify(out,null,1));console.error(`[fim] ${out.length} candidatos em ${saida}`);await b.close();
})();
