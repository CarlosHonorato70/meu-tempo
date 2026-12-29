import { html, useEffect, useLayoutEffect, useRef, useState } from '../externo/preact-htm.js';
import { acharProjeto } from '../nucleo/estado.js';
import { fecharFolha } from '../app/nav.js';
import { avisos, fecharAviso } from '../app/loja.js';
export { html, useEffect, useLayoutEffect, useRef, useState };

const I = {
  hoje: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h5', tarefas: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6.5h8M12 12.5h8M12 18.5h8',
  foco: 'M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2.5 2M9 2h6', semana: 'M3 5h18v15H3zM9 5v15M15 5v15M3 9h18', relatorios: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM9 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  mais: 'M12 5v14M5 12h14', menos: 'M5 12h14', esq: 'M15 5l-7 7 7 7', dir: 'M9 5l7 7-7 7', fechar: 'M6 6l12 12M18 6L6 18', certo: 'M5 13l4.5 4.5L19 7',
  play: 'M8 5l11 7-11 7z', pausa: 'M8 5v14M16 5v14', parar: 'M7 7h10v10H7z', lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', repetir: 'M4 11a7 7 0 0112-4l3 3M19 5v5h-5M20 13a7 7 0 01-12 4l-3-3M5 19v-5h5', busca: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', lapis: 'M4 20l1-4L16 5l3 3L8 19z',
};
export const Icone = ({ n, t = 22 }) => html`<svg class="ic" width=${t} height=${t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${I[n]} /></svg>`;

export const corDe = (e, idProjeto) => 'c' + (acharProjeto(e, idProjeto)?.cor || 0);
export const Projeto = ({ e, id }) => { const p = acharProjeto(e, id); return p ? html`<span class=${'proj c' + p.cor}>${p.nome}</span>` : null; };

/** Aviso com Desfazer. Com uma folha aberta ele fica dentro dela: fora do <dialog> nada recebe toque. */
export function Aviso() {
  const a = avisos.atual;
  return html`<div class=${'aviso' + (a ? ' ver' : '')} role="status">${a && html`<span>${a.texto}</span>${a.acao && html`<button type="button" onClick=${a.acao}>${a.rotulo}</button>`}<button type="button" class="so-icone" aria-label="Fechar aviso" onClick=${fecharAviso}><${Icone} n="fechar" t=${18} /></button>`}</div>`;
}

/** Folha: sobe de baixo no celular, fica no centro no computador. O <dialog> cuida do foco. */
export function Folha({ titulo, children, rodape, grande, aoFechar = fecharFolha }) {
  const r = useRef();
  useLayoutEffect(() => { const d = r.current, antes = document.activeElement; if (!d.open) d.showModal(); return () => { d.close(); if (antes?.isConnected) antes.focus?.(); }; }, []);
  return html`<dialog ref=${r} class=${'folha' + (grande ? ' grande' : '')} aria-label=${titulo} onCancel=${ev => { ev.preventDefault(); aoFechar(); }} onClick=${ev => { if (ev.target === r.current) aoFechar(); }}>
    <div class="folha-dentro"><header><h2>${titulo}</h2><button class="so-icone" aria-label="Fechar" onClick=${aoFechar}><${Icone} n="fechar" /></button></header>
    <div class="folha-corpo">${children}</div><${Aviso} />${rodape && html`<footer>${rodape}</footer>`}</div></dialog>`;
}

export const Opcoes = ({ nome, valor, itens, mudar, cheio }) => html`<div class=${'opcoes' + (cheio ? ' cheio' : '')} role="radiogroup" aria-label=${nome}>
  ${itens.map(([v, r]) => html`<label key=${v}><input type="radio" name=${nome} checked=${valor === v} onChange=${() => mudar(v)} /><span>${r}</span></label>`)}</div>`;

/** Número com botões grandes: − valor + */
export function Passos({ rotulo, valor, mudar, passo = 5, min = 5, max = 1440, mostrar = v => v, id }) {
  const ir = n => mudar(Math.min(max, Math.max(min, n)));
  return html`<div class="passos" role="group" aria-label=${rotulo}><button type="button" aria-label=${'Diminuir ' + rotulo} disabled=${valor <= min} onClick=${() => ir(valor % passo ? Math.floor(valor / passo) * passo : valor - passo)}><${Icone} n="menos" t=${18} /></button>
    <output id=${id}>${mostrar(valor)}</output><button type="button" aria-label=${'Aumentar ' + rotulo} disabled=${valor >= max} onClick=${() => ir(valor % passo ? Math.ceil(valor / passo) * passo : valor + passo)}><${Icone} n="mais" t=${18} /></button></div>`;
}
export const Vazio = ({ titulo, children }) => html`<div class="vazio"><p class="vazio-t">${titulo}</p>${children}</div>`;

/** Texto que só salva ao sair do campo ou apertar Enter. */
export function Texto({ valor, salvar, linhas, ...o }) {
  const [v, set] = useState(valor); useEffect(() => set(valor), [valor]);
  const fim = () => { if (v !== valor) salvar(v); };
  return linhas ? html`<textarea rows=${linhas} value=${v} onInput=${e => set(e.target.value)} onBlur=${fim} ...${o}></textarea>`
    : html`<input value=${v} onInput=${e => set(e.target.value)} onBlur=${fim} onKeyDown=${e => { if (e.key === 'Enter') e.target.blur(); }} ...${o} />`;
}
