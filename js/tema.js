// Aplica o tema antes de desenhar, para a tela não piscar.
(function () {
  var t = 'auto'; try { t = JSON.parse(localStorage.getItem('meutempo-v2')).ajustes.tema; } catch (e) { /* primeira abertura */ }
  window.meuTempoTema = function (v) {
    var escuro = v === 'escuro' || (v !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.tema = escuro ? 'escuro' : 'claro';
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = escuro ? '#13201c' : '#eaf0f9';
  };
  window.meuTempoTema(t);
})();
