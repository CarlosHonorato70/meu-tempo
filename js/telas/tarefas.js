import { html, Vazio, Opcoes, Icone } from './ui.js';
import { Cartao, EntradaRapida, PorDia } from './cartao.js';
import { Busca } from './hoje.js';
import { nav, ir, hoje } from '../app/nav.js';
import { filtrar } from '../nucleo/tarefas.js';

const VAZIOS = {
  abertas: ['Nenhuma tarefa aberta', 'Escreva a primeira no campo acima, como se falasse: “Ligar para o contador sexta 10h 15min”.'],
  caixa: ['Caixa de entrada vazia', 'Aqui aparece o que você anotou sem projeto, dia ou prazo. Bom sinal: está tudo organizado.'],
  atrasadas: ['Nada atrasado', 'Aqui aparece o que passou do prazo ou ficou de um dia anterior.'],
  feitas: ['Nada concluído ainda', 'Marque o quadradinho de uma tarefa quando terminar.'],
};
export function Tarefas({ e, agora, largo }) {
  const f = nav.filtro, h = hoje(), set = m => ir({ filtro: { ...f, ...m } }), l = filtrar(e, f, h), conta = k => filtrar(e, { lista: k }, h).length, atras = conta('atrasadas'), caixa = conta('caixa');
  const filtrando = f.texto || f.projeto || f.prio, mostrar = l.slice(0, 100), projetos = e.projetos.filter(p => !p.arquivado || p.id === f.projeto);
  // Filtro ligado nunca fica escondido; fechar a busca também limpa.
  const aberto = !!(largo || f.aberto || filtrando);
  const alternar = () => { if (aberto) return set({ aberto: false, texto: '', projeto: '', prio: 0 }); set({ aberto: true }); requestAnimationFrame(() => document.querySelector('[data-busca]')?.focus()); };
  return html`<div class="tela coluna-texto"><header class="topo-tela topo-tarefas"><h1>Tarefas</h1>${!largo && html`<button class="leve" aria-expanded=${aberto ? 'true' : 'false'} onClick=${alternar}><${Icone} n=${aberto ? 'fechar' : 'busca'} t=${18} /> ${aberto ? (filtrando ? 'Limpar busca' : 'Fechar busca') : 'Buscar'}</button>`}</header>
    <${EntradaRapida} e=${e} agora=${agora} extra=${{ projetoId: f.projeto }} />
    <${Opcoes} nome="Lista" valor=${f.lista} cheio itens=${[['abertas', 'Abertas'], ['caixa', `Entrada${caixa ? ` ${caixa}` : ''}`], ['atrasadas', `Atrasadas${atras ? ` ${atras}` : ''}`], ['feitas', 'Feitas']]} mudar=${lista => set({ lista })} />
    ${aberto && html`<div class="filtros"><${Busca} /><select aria-label="Filtrar por projeto" value=${f.projeto} onChange=${ev => set({ projeto: ev.target.value })}><option value="">Todos os projetos</option>${projetos.map(p => html`<option key=${p.id} value=${p.id}>${p.nome}</option>`)}</select>
    <select aria-label="Filtrar por prioridade" value=${f.prio} onChange=${ev => set({ prio: +ev.target.value })}><option value="0">Toda prioridade</option><option value="1">Alta</option><option value="2">Média</option><option value="3">Baixa</option></select></div>`}
    ${l.length ? html`${f.lista === 'abertas' ? html`<${PorDia} e=${e} lista=${l} agora=${agora} h=${h} max=${100} />` : html`<ul class="lista">${mostrar.map(t => html`<${Cartao} key=${t.id} e=${e} t=${t} agora=${agora} />`)}</ul>`}${l.length > 100 && html`<p class="nota">Mostrando 100 de ${l.length}. Use a busca para achar as outras.</p>`}`
      : filtrando ? html`<${Vazio} titulo="Nada encontrado"><p>Nenhuma tarefa combina com estes filtros.</p><button onClick=${() => set({ texto: '', projeto: '', prio: 0 })}>Limpar filtros</button><//>` : html`<${Vazio} titulo=${VAZIOS[f.lista][0]}><p>${VAZIOS[f.lista][1]}</p><//>`}</div>`;
}
