// app.js — navigation toggles and chart initialization
(function(){
  'use strict';

  let chartsRequested = false;

  function qs(sel, ctx=document) { return ctx.querySelector(sel); }
  function qsa(sel, ctx=document) { return Array.from(ctx.querySelectorAll(sel)); }

  function initCharts(Chart, [urbanCanvas, agricultureCanvas], data){
    const { years, urbanData, soyData, riceData, caneData } = data;
    const options = {
      responsive: true,
      maintainAspectRatio: false,
      spanGaps: false,
      locale: 'pt-BR',
      animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 250 },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          title: { display: true, text: 'Ano' },
          ticks: { color: '#526257', maxTicksLimit: 8, maxRotation: 0 }
        },
        y: {
          title: { display: true, text: 'Milhões de hectares' },
          ticks: { color: '#526257' }
        }
      }
    };

    new Chart(urbanCanvas, {
      type: 'line',
      data: {
        labels: years,
        datasets: [{
          label: 'Área urbanizada',
          data: urbanData,
          borderColor: '#27644e',
          backgroundColor: '#27644e',
          tension: 0.25,
          pointRadius: 2.5
        }]
      },
      options: { ...options, plugins: { legend: { display: true } } }
    });

    new Chart(agricultureCanvas, {
      type: 'line',
      data: {
        labels: years,
        datasets: [
          { label: 'Soja', data: soyData, borderColor: '#27644e', backgroundColor: '#27644e', tension: 0.25, pointRadius: 2.5 },
          { label: 'Arroz', data: riceData, borderColor: '#a45a25', backgroundColor: '#a45a25', borderDash: [5, 4], pointStyle: 'triangle', tension: 0.25, pointRadius: 2.5 },
          { label: 'Cana-de-açúcar', data: caneData, borderColor: '#365686', backgroundColor: '#365686', borderDash: [10, 4], pointStyle: 'rectRot', tension: 0.25, pointRadius: 2.5 }
        ]
      },
      options: { ...options, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true } } } }
    });
  }

  function parseCSV(text){
    return text.trim().split(/\r?\n/).filter(line => line.trim()).map(line => {
      // A trailing separator lets the same pattern read the last field, including empty fields.
      const record = line + ',';
      const matches = [...record.matchAll(/[ \t]*(?:"((?:[^"]|"")*)"[ \t]*|([^",]*)),/gy)];
      const last = matches[matches.length - 1];
      if (!last || last.index + last[0].length !== record.length) {
        throw new Error('Linha de CSV inválida.');
      }
      return matches.map(([, quoted, unquoted]) => (quoted ?? unquoted).replace(/""/g, '"').trim());
    });
  }

  function numFromBrazilianFormat(s){
    const value = s?.trim();
    const areaFormat = /^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:,\d+)?$/;
    if (!value || !areaFormat.test(value)) return null;

    const hectares = Number(value.replace(/[.\s]/g, '').replace(',', '.'));
    return Number.isFinite(hectares) ? hectares / 1_000_000 : null;
  }

  async function loadSeries(path, columns){
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path} (HTTP ${response.status})`);

    const [header, ...rows] = parseCSV(await response.text());
    if (!header || !rows.length) throw new Error(`CSV sem observações: ${path}`);

    const [yearIndex, ...valueIndexes] = ['Ano', ...columns].map(column => {
      const index = header.indexOf(column);
      if (index === -1 || index !== header.lastIndexOf(column)) {
        throw new Error(`Coluna ausente ou duplicada em ${path}: ${column}`);
      }
      return index;
    });

    const observations = new Map();
    for (const row of rows) {
      const year = Number(row[yearIndex]);
      if (row.length > header.length || !/^[1-9]\d{3}$/.test(row[yearIndex]) || observations.has(year)) {
        throw new Error(`Observação inválida ou ano duplicado em ${path}.`);
      }
      observations.set(year, valueIndexes.map(index => numFromBrazilianFormat(row[index])));
    }
    return observations;
  }

  async function loadData(){
    const results = await Promise.allSettled([
      loadSeries('data/urban.csv', ['Área Urbanizada']),
      loadSeries('data/agriculture.csv', ['Soja', 'Arroz', 'Cana'])
    ]);
    const [urban, agriculture] = results.map(result => {
      if (result.status === 'rejected') throw result.reason;
      return result.value;
    });

    const observedYears = [...urban.keys(), ...agriculture.keys()];
    const start = Math.min(...observedYears);
    const end = Math.max(...observedYears);
    const years = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    const align = (observations, column) => years.map(year => observations.get(year)?.[column] ?? null);

    return {
      years,
      urbanData: align(urban, 0),
      soyData: align(agriculture, 0),
      riceData: align(agriculture, 1),
      caneData: align(agriculture, 2)
    };
  }

  function loadChartLibrary(){
    if (typeof window.Chart === 'function') return Promise.resolve(window.Chart);

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/chart.js';
      function fail(){
        script.remove();
        reject(new Error('Não foi possível carregar o Chart.js.'));
      }
      script.addEventListener('load', () => {
        if (typeof window.Chart === 'function') resolve(window.Chart);
        else fail();
      }, { once: true });
      script.addEventListener('error', fail, { once: true });
      document.head.appendChild(script);
    });
  }

  async function loadAndInitCharts(){
    if (chartsRequested) return;
    chartsRequested = true;

    const status = qs('#chart-status');
    status.textContent = 'Carregando dados dos gráficos…';

    let data;
    try {
      data = await loadData();
    } catch (error) {
      console.error('Erro ao carregar os dados dos gráficos:', error);
      status.textContent = 'Não foi possível carregar os dados dos gráficos.';
      chartsRequested = false;
      return;
    }

    const canvases = [qs('#urbanGrowthChart'), qs('#agricultureChart')];
    const cards = canvases.map(canvas => canvas.closest('.chart-card'));
    let Chart;
    try {
      Chart = await loadChartLibrary();
      cards.forEach(card => { card.hidden = false; });
      initCharts(Chart, canvases, data);
      status.textContent = '';
    } catch (error) {
      canvases.forEach(canvas => {
        Chart?.getChart(canvas)?.destroy();
      });
      cards.forEach(card => { card.hidden = true; });
      console.error('Erro ao exibir os gráficos:', error);
      status.textContent = 'Não foi possível exibir os gráficos.';
      chartsRequested = false;
    }
  }

  function setupNav(){
    const nav = qs('.section-nav');
    const menuToggle = qs('.chapter-toggle');
    const readingNav = qs('.reading-nav');
    const previous = qs('.previous-chapter');
    const next = qs('.next-chapter');
    const currentLabel = qs('.current-chapter');

    const chapters = qsa('a', nav).map(link => {
      const section = document.getElementById(link.hash.slice(1));
      const heading = qs('h2', section);
      heading.tabIndex = -1;
      return { link, section, heading, title: link.lastElementChild.textContent };
    });
    const byHash = new Map(chapters.map(chapter => [chapter.link.hash, chapter]));

    function setMenuOpen(open){
      menuToggle.setAttribute('aria-expanded', String(open));
      if (open) menuToggle.scrollIntoView({ block: 'start' });
    }

    function setReadingLink(control, chapter){
      control.hidden = !chapter;
      if (chapter) {
        control.href = chapter.link.hash;
        qs('strong', control).textContent = chapter.title;
      }
    }

    function showChapter(chapter, { scroll = false, focus = false } = {}){
      for (const entry of chapters) {
        const selected = entry === chapter;
        entry.section.hidden = !selected;
        entry.section.classList.toggle('active', selected);
        if (selected) entry.link.setAttribute('aria-current', 'location');
        else entry.link.removeAttribute('aria-current');
      }

      const index = chapters.indexOf(chapter);
      currentLabel.textContent = chapter.title;
      setReadingLink(previous, chapters[index - 1]);
      setReadingLink(next, chapters[index + 1]);
      setMenuOpen(false);

      if (chapter.section.id === 'projecoes') loadAndInitCharts();
      if (focus) chapter.heading.focus({ preventScroll: true });
      if (scroll) chapter.heading.scrollIntoView({ block: 'start' });
    }

    function followChapter(event){
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const hash = event.currentTarget.hash;
      const chapter = byHash.get(hash);
      if (!chapter) return;

      event.preventDefault();
      if (location.hash !== hash) history.pushState(null, '', hash);
      showChapter(chapter, { scroll: true, focus: true });
    }

    menuToggle.hidden = false;
    readingNav.hidden = false;
    menuToggle.addEventListener('click', () => {
      setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
    });
    qs('.chapter-sidebar').addEventListener('keydown', event => {
      if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
      setMenuOpen(false);
      menuToggle.focus();
    });

    const controls = [...chapters.map(chapter => chapter.link), previous, next, ...qsa('.hero-actions a')];
    controls.forEach(control => control.addEventListener('click', followChapter));

    const initial = byHash.get(location.hash);
    showChapter(initial || chapters[0], { scroll: Boolean(initial) });

    window.addEventListener('hashchange', () => {
      const chapter = byHash.get(location.hash);
      if (chapter) showChapter(chapter, { scroll: true, focus: true });
      else if (!location.hash) {
        showChapter(chapters[0]);
        window.scrollTo(0, 0);
      }
    });
  }

  function setupAccordions(){
    qsa('#conteudo > section').forEach(section => {
      qsa(':scope > article', section).forEach((article, index) => {
        const heading = qs(':scope > h3', article);
        if (!heading) return;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'accordion-toggle';
        button.append(...heading.childNodes);
        heading.appendChild(button);

        const panel = document.createElement('div');
        panel.id = `${section.id}-subsecao-${index + 1}`;
        panel.className = 'accordion-panel';
        while (heading.nextSibling) panel.appendChild(heading.nextSibling);
        article.appendChild(panel);

        panel.hidden = index > 0;
        button.setAttribute('aria-controls', panel.id);
        button.setAttribute('aria-expanded', String(!panel.hidden));
        button.addEventListener('click', () => {
          panel.hidden = !panel.hidden;
          button.setAttribute('aria-expanded', String(!panel.hidden));
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupAccordions();
    setupNav();
  }, { once: true });

})();
