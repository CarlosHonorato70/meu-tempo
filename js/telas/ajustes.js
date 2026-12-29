import { html, useEffect, useState, Icone, Opcoes, Passos, Texto } from './ui.js';
import { Linha } from './folhas.js';
import { Sincronia } from './nuvem.js';
import { nuvem } from '../app/nuvem.js';
import { mudar, avisar, substituir, copiaAntiga, apagarCopiaAntiga, travada } from '../app/loja.js';
import { baixar, instalado, ehIOS } from '../app/aparelho.js';
import { listar } from '../app/copias.js';
import { hoje, abrirFolha } from '../app/nav.js';
import { paraBackup, deBackup } from '../nucleo/backup.js';
import { hm, deHm, duracao, diaDe, nomeDia, dataLonga } from '../nucleo/datas.js';

export const instalar = { pedido: null };
export const NOMES_CORES = ['cinza', 'azul', 'laranja', 'água', 'amarelo', 'rosa', 'verde', 'violeta', 'vermelho'];

export async function baixarBackup(e) { const ok = await baixar(`meu-tempo-${hoje()}.json`, paraBackup(e), 'application/json'); if (ok && !travada()) mudar(x => { x.ultimoBackup = Date.now(); }, { desfazer: false }); }

export function Ajustes({ e }) {
  const a = e.ajustes, set = m => mudar(x => { Object.assign(x.ajustes, m); }), h = hoje(), [copias, setCopias] = useState([]), [conf, setConf] = useState(null), antiga = copiaAntiga(), [confAntiga, setCA] = useState(false);
  useEffect(() => { listar().then(setCopias, () => {}); }, []);
  const Hora = (k, r, ok) => html`<${Linha} r=${r}><input type="time" aria-label=${r} value=${hm(a[k])} onChange=${ev => { const v = ev.target.value && deHm(ev.target.value); if (v === '' || !ok(v)) { ev.target.value = hm(a[k]); return avisar('O fim precisa ser depois do início.', null, ''); } set({ [k]: v }); }} /><//>`;
  const Liga = (k, r) => html`<label class="linha liga"><span>${r}</span><input type="checkbox" role="switch" checked=${a[k]} onChange=${ev => set({ [k]: ev.target.checked })} /></label>`;
  const escolher = ev => { const f = ev.target.files[0], c = ev.target; if (!f) return; f.text().then(t => setConf({ e: deBackup(t), nome: f.name })).catch(x => avisar(x.message || 'Não consegui ler o arquivo.', null, '', 9000)).finally(() => { c.value = ''; }); };
  const previa = (r, onde) => html`<div class="recado" role="alertdialog" aria-label="Confirmar restauração"><p><b>Restaurar ${onde}?</b> Tem ${r.tarefas.filter(t => !t.excluida).length} tarefas, ${r.blocos.length} blocos e ${r.registros.length} registros. Vai substituir o que está no app agora. Dá para desfazer logo em seguida.${nuvem.ligado ? ' Vale para todos os seus aparelhos.' : ''}</p><div class="linha-botoes"><button class="p" onClick=${() => { substituir(r, 'Backup restaurado.'); setConf(null); }}>Restaurar</button><button onClick=${() => setConf(null)}>Cancelar</button></div></div>`;
  return html`<div class="tela ajustes coluna-texto"><header class="topo-tela"><h1>Ajustes</h1></header>
    <section><h2>Aparência</h2><${Opcoes} nome="Tema" cheio valor=${a.tema} itens=${[['auto', 'Do aparelho'], ['claro', 'Claro'], ['escuro', 'Escuro']]} mudar=${tema => set({ tema })} /></section>
    <section><h2>Meu dia</h2><${Linha} r="Limite de trabalho planejado"><${Passos} rotulo="limite" valor=${a.capacidade} passo=${30} min=${30} mostrar=${duracao} mudar=${capacidade => set({ capacidade })} /><//>
      ${Hora('inicioDia', 'Começo do expediente', v => v < a.fimDia)}${Hora('fimDia', 'Fim do expediente', v => v > a.inicioDia)}${Liga('almoco', 'Reservar o almoço')}${a.almoco && html`${Hora('almocoInicio', 'Almoço começa', v => v < a.almocoFim)}${Hora('almocoFim', 'Almoço termina', v => v > a.almocoInicio)}`}</section>
    <section><h2>Foco</h2>${Liga('som', 'Som ao terminar')}${Liga('telaAcesa', 'Manter a tela acesa durante o foco')}<p class="nota">O tempo continua certo com o app fechado ou o celular bloqueado. O som só toca com o app aberto na tela.</p></section>
    <section><h2>Projetos</h2>${e.projetos.length ? html`<ul class="projetos">${e.projetos.map(p => html`<li key=${p.id} class=${`c${p.cor}${p.arquivado ? ' arquivado' : ''}`}><select class="cor" aria-label=${`Cor de ${p.nome}`} value=${p.cor} onChange=${ev => mudar(x => { x.projetos.find(y => y.id === p.id).cor = +ev.target.value; })}>${NOMES_CORES.map((n, i) => html`<option key=${i} value=${i}>${n}</option>`)}</select><${Texto} aria-label="Nome do projeto" valor=${p.nome} maxlength="80" salvar=${v => v.trim() && mudar(x => { x.projetos.find(y => y.id === p.id).nome = v.trim(); })} /><button onClick=${() => mudar(x => { const y = x.projetos.find(z => z.id === p.id); y.arquivado = !y.arquivado; })}>${p.arquivado ? 'Reativar' : 'Arquivar'}</button></li>`)}</ul>` : html`<p class="nota">Projetos nascem quando você escreve # em uma tarefa. Exemplo: “Laudo #clínica”.</p>`}</section>
    <${Sincronia} e=${e} />
    <section id="backup"><h2>Backup</h2><p class="nota">${nuvem.ligado ? 'Mesmo com a sincronia, baixe um backup de vez em quando: é ele que salva seus dados se você perder todos os aparelhos.' : 'Seus dados ficam só neste navegador, neste aparelho.'} ${e.ultimoBackup ? `Último backup: ${nomeDia(diaDe(e.ultimoBackup), h)}.` : 'Você ainda não baixou um backup.'}</p>
      <div class="linha-botoes"><button class="p" disabled=${!!travada()} onClick=${() => baixarBackup(e)}>Baixar backup</button><label class="botao">Restaurar backup<input type="file" class="oculto" accept=".json,application/json" onChange=${escolher} /></label></div>
      ${conf && previa(conf.e, `“${conf.nome}”`)}
      ${copias.length > 0 && html`<details><summary>Cópias automáticas deste aparelho</summary><ul class="copias">${copias.map(c => html`<li key=${c.dia}><span>${dataLonga(c.dia)}</span><button onClick=${() => { try { setConf({ e: deBackup(c.texto), nome: 'cópia de ' + dataLonga(c.dia) }); } catch (x) { avisar(x.message); } }}>Restaurar</button></li>`)}</ul></details>`}
      ${antiga && html`<div class="quadro"><p><b>Cópia do app antigo guardada.</b> ${antiga.tarefas} tarefas e ${antiga.registros} registros, do jeito que estavam.${e.migradoEm ? ` No app novo: ${e.tarefas.length} tarefas e ${e.registros.length} registros.` : ''}</p><div class="linha-botoes"><button onClick=${() => baixar('meu-tempo-copia-antiga.json', antiga.texto, 'application/json')}>Baixar cópia antiga</button>
        ${e.migradoEm > 0 && (confAntiga ? html`<button class="perigo" onClick=${() => { apagarCopiaAntiga(); setCA(false); }}>Sim, apagar a cópia antiga</button><button onClick=${() => setCA(false)}>Manter</button>` : html`<button onClick=${() => setCA(true)}>Já conferi, apagar cópia</button>`)}</div></div>`}</section>
    <section><h2>Instalar no aparelho</h2>${instalado() ? html`<p class="nota">O app já está instalado.</p>` : instalar.pedido ? html`<button class="p" onClick=${async () => { instalar.pedido.prompt(); await instalar.pedido.userChoice; instalar.pedido = null; avisar('Pronto.', null, '', 1500); }}>Instalar o Meu Tempo</button>`
      : ehIOS() ? html`<ol class="passos-lista"><li>Baixe um backup aqui em cima. No iPhone, o app instalado guarda os dados separado do Safari.</li><li>No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.</li><li>Abra pelo ícone novo e use “Restaurar backup”.</li></ol>` : html`<p class="nota">No Chrome ou no Edge, abra o menu do navegador e escolha “Instalar”. No Safari do Mac: Arquivo, “Adicionar ao Dock”. O app instalado no Mac pelo Safari guarda os dados separado: leve um backup.</p>`}</section>
    <section><h2>Sobre</h2><div class="linha-botoes"><button onClick=${() => abrirFolha('atalhos')}>Atalhos do teclado</button><a class="botao" href="CREDITOS.md" target="_blank" rel="noopener">Créditos e licenças</a></div><p class="nota">Sem anúncios e sem rastreamento. ${nuvem.ligado ? 'O que sai deste aparelho vai embaralhado, e só os seus aparelhos têm a chave.' : 'Nada sai deste aparelho.'}</p></section></div>`;
}
