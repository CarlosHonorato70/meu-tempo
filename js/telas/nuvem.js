import { html, useEffect, useState, Passos } from './ui.js';
import { Linha } from './folhas.js';
import { mudar, avisar } from '../app/loja.js';
import { hoje } from '../app/nav.js';
import { podeSincronizar, temChaveDeAcesso } from '../app/chave.js';
import * as N from '../app/nuvem.js';
import { hm, minutoDe, diaDe, nomeDia } from '../nucleo/datas.js';

const falha = e => avisar(e.message || 'Não deu certo. Tente de novo.', null, '', 10000);
const quando = ms => `${nomeDia(diaDe(ms), hoje())}, ${hm(minutoDe(ms))}`;

/** Botão que espera a resposta e não aceita toque repetido. */
function Acao({ fazer, children, ...o }) {
  const [oc, set] = useState(false);
  return html`<button ...${o} disabled=${oc || o.disabled} aria-busy=${oc} onClick=${async () => { set(true); try { await fazer(); } catch (e) { falha(e); } finally { set(false); } }}>${children}</button>`;
}

export function Sincronia({ e }) {
  if (!N.temNuvem()) return null;
  return html`<section id="sincronia"><h2>Sincronizar aparelhos</h2>${!podeSincronizar() ? html`<p class="nota">Este navegador é antigo demais para a sincronia. Atualize o aparelho.</p>` : N.nuvem.ligado ? html`<${Ligada} e=${e} />` : html`<${Desligada} />`}</section>`;
}

function Entrar({ aoVoltar }) {
  const [p, set] = useState({ passo: 'espera' }), [codigo, setCodigo] = useState(''), [tem, setTem] = useState(false);
  // O pedido vai antes do toque: o iPhone só mostra o Face ID logo depois de tocar.
  const abrir = async () => { set({ passo: 'espera' }); try { const s = await N.situacaoDaNuvem(); set(s.existe ? { passo: 'escolha', d: await N.pedirDesafio() } : { passo: 'primeiro' }); } catch (x) { set({ passo: 'falhou', texto: x.message }); } };
  useEffect(() => {
    temChaveDeAcesso().then(setTem);
    // Endereço de entrada aberto no computador do dono já traz o código.
    const m = location.hash.match(/^#entrada=([\w-]{12,200})$/); if (m) { setCodigo(m[1]); history.replaceState(history.state, '', location.pathname + location.search); }
    abrir();
  }, []);
  const voltar = html`<button onClick=${aoVoltar}>Cancelar</button>`;
  if (p.passo === 'espera') return html`<p class="nota" role="status">Falando com o servidor…</p>`;
  if (p.passo === 'falhou') return html`<p class="ruim" role="alert">${p.texto}</p><div class="linha-botoes"><${Acao} class="p" fazer=${abrir}>Tentar de novo<//>${voltar}</div>`;
  if (p.passo === 'primeiro') return html`<label class="campo"><span>Código de entrada</span><input value=${codigo} autocomplete="off" autocapitalize="off" spellcheck=${false} onInput=${ev => setCodigo(ev.target.value)} /></label><p class="nota">Só no primeiro aparelho. Ele impede que outra pessoa comece no seu lugar.</p>
    <div class="linha-botoes"><${Acao} class="p" disabled=${codigo.trim().length < 12} fazer=${async () => set({ passo: 'criar', d: await N.pedirDesafio(codigo) })}>Continuar<//>${voltar}</div>`;
  if (p.passo === 'criar' || p.passo === 'criarconvite') {
    const ligar = sem => () => (p.passo === 'criar' ? N.comecar(codigo, p.d, sem) : N.entrarComConvite(p.c, sem));
    return html`<p>${tem ? 'Código certo. Crie a chave de acesso deste aparelho, com o rosto, a digital ou o PIN. Ela serve para entrar de novo sem código.' : 'Código certo. Falta só ligar.'}</p><div class="linha-botoes">${tem && html`<${Acao} class="p" fazer=${ligar(false)}>Criar chave de acesso<//>`}<${Acao} class=${tem ? '' : 'p'} fazer=${ligar(true)}>${tem ? 'Ligar sem chave' : 'Ligar este aparelho'}<//>${voltar}</div>`;
  }
  if (p.passo === 'recomecar') return html`<p>Use isto só se nenhum aparelho seu está mais ligado. A cópia da nuvem é apagada, e este aparelho começa uma nova com o que tem nele.</p><label class="campo"><span>Código de entrada</span><input value=${codigo} autocomplete="off" autocapitalize="off" spellcheck=${false} onInput=${ev => setCodigo(ev.target.value)} /></label><p class="nota">Está guardado no Cofre do Hub.</p>
    <div class="linha-botoes"><${Acao} class="perigo" disabled=${codigo.trim().length < 12} fazer=${async () => { await N.recomecarNuvem(codigo); await abrir(); }}>Apagar a nuvem e recomeçar<//><button onClick=${() => set({ ...p, passo: 'escolha' })}>Voltar</button></div>`;
  if (p.passo === 'codigo') return html`<p class="nota">No aparelho já ligado, abra Ajustes e toque em “Ligar outro aparelho”. Digite aqui o código que aparecer lá.</p><label class="campo"><span>Código do outro aparelho</span><input class="codigo-campo" value=${codigo} autocomplete="off" autocapitalize="characters" spellcheck=${false} maxlength="24" placeholder="ABCD EFGH JKMN PQRS" onInput=${ev => setCodigo(ev.target.value)} /></label>
    <div class="linha-botoes"><${Acao} class="p" disabled=${codigo.replace(/\W/g, '').length < 16} fazer=${async () => set({ passo: 'criarconvite', c: await N.abrirConvite(codigo) })}>Continuar<//><button onClick=${() => set({ ...p, passo: 'escolha' })}>Voltar</button></div>`;
  if (p.passo === 'trancada') return html`<p class="ruim" role="alert">A chave confere, mas não consegue abrir os dados da nuvem.</p><p>Se outro aparelho ainda está ligado, peça um código nele. Se não há mais nenhum, apague a cópia da nuvem e comece de novo. O que está neste aparelho continua aqui.</p>
    <div class="linha-botoes"><button class="p" onClick=${() => { setCodigo(''); set({ ...p, passo: 'codigo' }); }}>Tenho um código</button><${Acao} class="perigo" fazer=${async () => { await N.apagarTrancada(); await abrir(); }}>Apagar a nuvem e recomeçar<//>${voltar}</div><p class="nota">Para recomeçar, você vai precisar do código de entrada, guardado no Cofre do Hub.</p>`;
  return html`<p>Você já usa a sincronia em outro aparelho.</p><div class="linha-botoes"><button class="p" onClick=${() => { setCodigo(''); set({ ...p, passo: 'codigo' }); }}>Tenho um código</button>${tem && html`<${Acao} fazer=${() => N.entrarComChave(p.d).catch(x => { if (!x.trancada) throw x; set({ ...p, passo: 'trancada' }); })}>Entrar com a chave de acesso<//>`}<button onClick=${() => { setCodigo(''); set({ ...p, passo: 'recomecar' }); }}>Perdi os outros aparelhos</button>${voltar}</div>${tem && html`<p class="nota">A chave de acesso serve se este aparelho já foi ligado antes, ou se ela veio pela sua conta Apple ou Google.</p>`}`;
}

function Desligada() {
  const [aberto, set] = useState(/^#entrada=/.test(location.hash));
  return html`<p class="nota">Veja as mesmas tarefas em todos os seus aparelhos e receba lembretes com o app fechado. Os dados saem daqui embaralhados: nem o servidor consegue ler.</p>${aberto ? html`<div class="quadro"><${Entrar} aoVoltar=${() => set(false)} /></div>` : html`<button class="p" onClick=${() => set(true)}>Ligar a sincronia</button>`}`;
}

const FASES = { ocupado: 'Sincronizando…', pronto: 'Tudo em dia', semrede: 'Sem conexão', entrar: 'Precisa entrar de novo', erro: 'Atenção' };
function Ligada({ e }) {
  const n = N.nuvem, [convite, setC] = useState(null), [conf, setConf] = useState(''), [reentrar, setR] = useState(false), fora = n.fase === 'entrar', este = n.aparelhos?.find(a => a.este), so = !fora && este && !este.guarda && n.aparelhos.length === 1;
  useEffect(() => { if (!fora) N.verAparelhos().catch(() => {}); }, [fora]);
  useEffect(() => { if (!convite) return; const t = setTimeout(() => setC(null), convite.ate - Date.now()); return () => clearTimeout(t); }, [convite]);
  const perguntar = (id, texto, botao, fazer) => conf === id && html`<div class="recado" role="alertdialog" aria-label=${botao}><p>${texto}</p><div class="linha-botoes"><${Acao} class="perigo" fazer=${async () => { await fazer(); setConf(''); }}>${botao}<//><button onClick=${() => setConf('')}>Cancelar</button></div></div>`;
  return html`<p class="estado-nuvem" role="status"><b>${FASES[n.fase]}</b>${n.fase === 'pronto' && n.ultima ? ` · ${quando(n.ultima)}` : ''}</p>${n.texto && html`<p class=${n.fase === 'erro' || fora ? 'ruim' : 'nota'}>${n.texto}</p>`}
    ${fora ? (reentrar ? html`<div class="quadro"><${Entrar} aoVoltar=${() => setR(false)} /></div>` : html`<div class="linha-botoes"><button class="p" onClick=${() => setR(true)}>Entrar de novo</button><button onClick=${() => setConf('sair')}>Sair da sincronia</button></div>`)
    : html`<div class="linha-botoes"><button class="p" disabled=${n.fase === 'ocupado'} onClick=${N.sincronizarJa}>Sincronizar agora</button><${Acao} fazer=${async () => setC(await N.convidar())}>Ligar outro aparelho<//></div>
      ${convite && html`<div class="quadro"><p>No outro aparelho: Ajustes, “Ligar a sincronia”, “Tenho um código”.</p><p class="codigo" aria-label="Código">${convite.codigo}</p><p class="nota">Vale até ${hm(minutoDe(convite.ate))} e só uma vez. Não envie para ninguém. No iPhone, instale o app antes e digite dentro dele.</p></div>`}
      <${Lembretes} e=${e} />
      ${n.aparelhos && html`<h3>Aparelhos ligados</h3><ul class="copias">${n.aparelhos.map(a => html`<li key=${a.id}><span>${a.nome}${a.este ? html` <b>(este)</b>` : ''}<br /><span class="nota">${a.este ? 'Usando agora' : `Visto ${quando(a.vista)}`}${a.avisa ? ' · recebe lembretes' : ''}</span></span>${!a.este && html`<button aria-label=${`Remover ${a.nome}`} onClick=${() => setConf(a.id)}>Remover</button>`}</li>${perguntar(a.id, `${a.nome} para de sincronizar. O que já está nele continua lá, e ele só volta com um código novo.`, 'Remover aparelho', () => N.removerAparelho(a.id))}`)}</ul>`}
      <div class="linha-botoes"><button onClick=${async () => { await N.verAparelhos().catch(() => {}); setConf('sair'); }}>Sair neste aparelho</button><button class="perigo" onClick=${() => setConf('tudo')}>Apagar tudo da nuvem</button></div>`}
    ${so ? perguntar('sair', 'Este é o único aparelho ligado, e ele não conseguiria reabrir a cópia da nuvem depois. Por isso, sair também apaga essa cópia. Suas tarefas continuam neste aparelho.', 'Sair e apagar da nuvem', N.apagarNuvem)
      : perguntar('sair', `Este aparelho para de sincronizar e de receber lembretes. Suas tarefas continuam nele.${este?.guarda ? '' : ' Para voltar, talvez você precise do código de outro aparelho ligado.'}`, 'Sair', N.sair)}
    ${perguntar('tudo', 'Apaga a cópia da nuvem e desliga todos os aparelhos. O que está em cada aparelho continua lá.', 'Apagar da nuvem', N.apagarNuvem)}`;
}

function Lembretes({ e }) {
  const p = N.podeLembrar(), a = e.ajustes, n = N.nuvem, set = m => mudar(x => { Object.assign(x.ajustes, m); }), [oc, setOc] = useState(false);
  const alternar = async ev => { const quer = ev.target.checked; ev.target.checked = n.lembretes; setOc(true); try { await (quer ? N.ligarLembretes() : N.desligarLembretes()); } catch (x) { falha(x); } finally { setOc(false); } };
  return html`<h3>Lembretes com o app fechado</h3>${p && !n.lembretes ? html`<p class="nota">${{ instalar: 'No iPhone, os lembretes só funcionam com o app instalado na Tela de Início (iOS 16.4 ou mais novo). Veja “Instalar no aparelho”, mais abaixo.', negado: 'As notificações estão bloqueadas para este app. Libere nas configurações do aparelho e volte aqui.', sem: 'Este navegador não recebe lembretes.' }[p]}</p>`
    : html`<label class="linha liga"><span>Avisar neste aparelho</span><input type="checkbox" role="switch" disabled=${oc} checked=${n.lembretes} onChange=${alternar} /></label>
      ${n.lembretes && html`<label class="linha liga"><span>Mostrar o nome da tarefa no aviso</span><input type="checkbox" role="switch" checked=${n.nomes} onChange=${ev => N.mostrarNomes(ev.target.checked).catch(falha)} /></label>
      <label class="linha liga"><span>Avisar antes dos blocos do dia</span><input type="checkbox" role="switch" checked=${a.avisarBlocos} onChange=${ev => set({ avisarBlocos: ev.target.checked })} /></label>
      ${a.avisarBlocos && html`<${Linha} r="Quanto antes"><${Passos} rotulo="antecedência" valor=${a.avisoAntes} passo=${5} min=${0} max=${60} mostrar=${v => (v ? `${v} min` : 'na hora')} mudar=${avisoAntes => set({ avisoAntes })} /><//>`}`}
      <p class="nota">Avisa quando o foco e a pausa terminam${a.avisarBlocos ? ' e antes de cada bloco' : ''}. O servidor só conhece os horários. O aviso pode atrasar um pouco se o celular estiver sem internet ou economizando bateria.</p>`}`;
}
