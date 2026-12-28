/* GII Feedback Engine v1.0.0
 * Motor de retroalimentación formativa para Guías Interactivas Imprimibles.
 * Sin dependencias externas. Funciona offline en un único navegador.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GIIEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ENGINE_VERSION = '1.0.0';
  const STATE_FORMAT = 'GII-ENGINE-STATE';

  const DEFAULTS = {
    guideId: 'gii-guide',
    guideVersion: 1,
    storageKey: null,
    form: '#giiForm',
    questionSelector: '[data-gii-question]',
    sectionSelector: '[data-gii-section]',
    debounceMs: 250,
    autoSave: true,
    autoInjectFeedback: true,
    autoInjectSectionButtons: false,
    invalidateOnEdit: true,
    answerRevealDefault: false,
    locale: 'es-CL',
    ui: {
      saveState: '#saveState',
      answeredBar: '#meterBar',
      answeredPercent: '#progressText',
      answeredCount: '#answeredText',
      masteryBar: '#masteryBar',
      masteryPercent: '#masteryText',
      masteryCount: '#verifiedText',
      verifyAllButton: '[data-gii-verify-all]',
      backupButton: '#backupBtn',
      restoreButton: '#restoreBtn',
      restoreInput: '#restoreFile',
      resetButton: '#resetBtn',
      printButton: '#printBtn',
      summary: '[data-gii-summary]',
      liveRegion: '[data-gii-live]'
    },
    messages: {
      correct: 'Correcto.',
      incorrect: 'Revisa esta respuesta.',
      unanswered: 'Falta responder.',
      manual: 'Respuesta registrada. Será revisada por el profesor.',
      edited: 'Respuesta modificada. Vuelve a verificarla.',
      restored: 'Trabajo restaurado.',
      reset: 'Respuestas eliminadas.',
      incompatibleBackup: 'El archivo no corresponde a esta guía.'
    },
    questions: {},
    rules: []
  };

  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const merge = (base, extra) => {
    const out = { ...base };
    Object.entries(extra || {}).forEach(([k, v]) => {
      if (v && typeof v === 'object' && !Array.isArray(v) && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = merge(base[k], v);
      else out[k] = v;
    });
    return out;
  };

  function normalizeText(value, opts = {}) {
    let s = value == null ? '' : String(value);
    if (opts.trim !== false) s = s.trim();
    if (opts.collapseWhitespace !== false) s = s.replace(/\s+/g, ' ');
    if (!opts.caseSensitive) s = s.toLocaleLowerCase(opts.locale || 'es');
    if (opts.foldAccents) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return s;
  }

  function parseNumber(value, opts = {}) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
    let s = String(value == null ? '' : value).trim();
    if (!s) return NaN;
    s = s.replace(/\s+/g, ' ').replace(',', '.');
    if (Array.isArray(opts.units) && opts.units.length) {
      const unitPattern = opts.units
        .map(u => String(u).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|');
      s = s.replace(new RegExp('\\s*(?:' + unitPattern + ')\\s*$', 'i'), '').trim();
    }
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function arrayEqual(a, b, unordered = false) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    const aa = a.map(v => String(v));
    const bb = b.map(v => String(v));
    if (unordered) {
      aa.sort(); bb.sort();
    }
    return aa.every((v, i) => v === bb[i]);
  }

  const validators = {
    choice(value, q) {
      const accepted = q.accepted || (Array.isArray(q.answer) ? q.answer : [q.answer]);
      const nv = normalizeText(value, q.normalize);
      return accepted.some(a => normalizeText(a, q.normalize) === nv);
    },

    text(value, q) {
      const accepted = q.accepted || (Array.isArray(q.answer) ? q.answer : [q.answer]);
      const nv = normalizeText(value, q.normalize);
      if (q.regex) {
        const re = q.regex instanceof RegExp ? q.regex : new RegExp(q.regex, q.regexFlags || 'i');
        return re.test(String(value == null ? '' : value));
      }
      return accepted.some(a => normalizeText(a, q.normalize) === nv);
    },

    number(value, q) {
      const n = parseNumber(value, q);
      if (!Number.isFinite(n)) return false;
      if (Number.isFinite(q.min) && n < q.min) return false;
      if (Number.isFinite(q.max) && n > q.max) return false;
      const tol = Number.isFinite(Number(q.tolerance)) ? Math.abs(Number(q.tolerance)) : 0;
      if (Array.isArray(q.accepted) && q.accepted.length) {
        return q.accepted.some(v => Number.isFinite(Number(v)) && Math.abs(n - Number(v)) <= tol);
      }
      if (q.answer == null) return true;
      const target = Number(q.answer);
      if (!Number.isFinite(target)) return false;
      return Math.abs(n - target) <= tol;
    },

    multiselect(value, q) {
      const expected = q.answer || q.accepted || [];
      return arrayEqual(value || [], expected, q.unordered !== false);
    },

    sequence(value, q) {
      return arrayEqual(value || [], q.answer || [], false);
    },

    manual() { return null; }
  };

  function createState(config) {
    return {
      format: STATE_FORMAT,
      engineVersion: ENGINE_VERSION,
      guideId: config.guideId,
      guideVersion: config.guideVersion,
      savedAt: null,
      answers: {},
      assessment: {},
      rules: {}
    };
  }

  function statusClass(status) {
    return 'gii-status-' + String(status || 'idle').replace(/[^a-z0-9_-]/gi, '-');
  }

  class Engine {
    constructor(userConfig = {}) {
      this.config = merge(DEFAULTS, userConfig);
      this.config.storageKey = this.config.storageKey || `gii:${this.config.guideId}:v${this.config.guideVersion}`;
      this.form = null;
      this.state = createState(this.config);
      this.saveTimer = null;
      this.bound = false;
      this.liveRegion = null;
    }

    init() {
      if (typeof document === 'undefined') throw new Error('GIIEngine.init requiere un documento HTML.');
      this.form = typeof this.config.form === 'string' ? document.querySelector(this.config.form) : this.config.form;
      if (!this.form) throw new Error(`No se encontró el formulario GII: ${this.config.form}`);
      this.liveRegion = this.$(this.config.ui.liveRegion);
      if (!this.liveRegion) {
        this.liveRegion = document.createElement('div');
        this.liveRegion.className = 'gii-sr-only';
        this.liveRegion.setAttribute('aria-live', 'polite');
        document.body.appendChild(this.liveRegion);
      }
      this.prepareQuestionUI();
      this.restoreLocal();
      this.bind();
      this.refresh();
      this.emit('ready', this.getSummary());
      return this;
    }

    $(selector) {
      if (!selector || typeof document === 'undefined') return null;
      return typeof selector === 'string' ? document.querySelector(selector) : selector;
    }

    $all(selector, rootNode) {
      if (!selector || typeof document === 'undefined') return [];
      return [...(rootNode || document).querySelectorAll(selector)];
    }

    questionElements() {
      return this.$all(this.config.questionSelector, this.form);
    }

    getQuestionElement(id) {
      return this.questionElements().find(el => el.getAttribute('data-gii-question') === id) || null;
    }

    getQuestionConfig(id) {
      const q = this.config.questions[id] || {};
      return merge({ id, type: 'manual', required: true, hints: [], revealAnswer: this.config.answerRevealDefault }, q);
    }

    prepareQuestionUI() {
      this.questionElements().forEach(el => {
        const id = el.getAttribute('data-gii-question');
        if (!id) return;
        el.classList.add('gii-question');
        if (!el.querySelector('[data-gii-feedback]') && this.config.autoInjectFeedback) {
          const fb = document.createElement('div');
          fb.setAttribute('data-gii-feedback', '');
          fb.className = 'gii-feedback';
          fb.setAttribute('role', 'status');
          fb.setAttribute('aria-live', 'polite');
          el.appendChild(fb);
        }
      });

      if (this.config.autoInjectSectionButtons) {
        this.$all(this.config.sectionSelector, this.form).forEach(section => {
          const id = section.getAttribute('data-gii-section');
          if (!id || section.querySelector('[data-gii-verify-section]')) return;
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'gii-verify-section';
          button.setAttribute('data-gii-verify-section', id);
          button.textContent = 'Verificar esta sección';
          section.appendChild(button);
        });
      }
    }

    controlsForQuestion(id) {
      const el = this.getQuestionElement(id);
      if (!el) return [];
      const q = this.getQuestionConfig(id);
      if (q.name) return this.$all(`[name="${CSS.escape(q.name)}"]`, this.form);
      return this.$all('input[name], select[name], textarea[name]', el);
    }

    readQuestionValue(id) {
      const q = this.getQuestionConfig(id);
      const controls = this.controlsForQuestion(id);
      if (!controls.length) return '';
      if (q.type === 'multiselect') return controls.filter(c => c.checked).map(c => c.value);
      if (q.type === 'sequence') return controls.map(c => c.value);
      const first = controls[0];
      if (first.type === 'radio') return controls.find(c => c.checked)?.value || '';
      if (first.type === 'checkbox') return first.checked ? first.value || true : '';
      return first.value;
    }

    writeQuestionValue(id, value) {
      const q = this.getQuestionConfig(id);
      const controls = this.controlsForQuestion(id);
      if (!controls.length) return;
      if (q.type === 'multiselect') {
        const set = new Set(Array.isArray(value) ? value.map(String) : []);
        controls.forEach(c => { c.checked = set.has(String(c.value)); });
        return;
      }
      if (q.type === 'sequence') {
        controls.forEach((c, i) => { c.value = Array.isArray(value) ? (value[i] ?? '') : ''; });
        return;
      }
      const first = controls[0];
      if (first.type === 'radio') controls.forEach(c => { c.checked = String(c.value) === String(value); });
      else if (first.type === 'checkbox') first.checked = Boolean(value);
      else first.value = value ?? '';
    }

    isAnswered(id) {
      const q = this.getQuestionConfig(id);
      const v = this.readQuestionValue(id);
      if (q.required === false) return true;
      if (Array.isArray(v)) return v.length > 0 && v.every(x => String(x ?? '').trim().length > 0);
      return String(v ?? '').trim().length > 0;
    }

    serializeAnswers() {
      const out = {};
      this.questionElements().forEach(el => {
        const id = el.getAttribute('data-gii-question');
        if (id) out[id] = this.readQuestionValue(id);
      });
      return out;
    }

    hydrateAnswers(answers = {}) {
      Object.entries(answers).forEach(([id, value]) => this.writeQuestionValue(id, value));
    }

    scheduleSave() {
      if (!this.config.autoSave) return;
      this.setSaveState('Guardando…');
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.saveLocal(), this.config.debounceMs);
    }

    saveLocal() {
      this.state.answers = this.serializeAnswers();
      this.state.savedAt = new Date().toISOString();
      try {
        localStorage.setItem(this.config.storageKey, JSON.stringify(this.state));
        const t = new Date().toLocaleTimeString(this.config.locale, { hour: '2-digit', minute: '2-digit' });
        this.setSaveState(`Guardado ${t}`);
        this.emit('saved', clone(this.state));
        return true;
      } catch (err) {
        this.setSaveState('No se pudo guardar');
        return false;
      }
    }

    restoreLocal() {
      try {
        const raw = localStorage.getItem(this.config.storageKey);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!this.isCompatibleState(parsed)) return false;
        this.state = parsed;
        this.hydrateAnswers(parsed.answers || {});
        this.setSaveState('Respuestas recuperadas');
        return true;
      } catch (_) { return false; }
    }

    isCompatibleState(data) {
      return data && data.format === STATE_FORMAT && data.guideId === this.config.guideId && String(data.guideVersion) === String(this.config.guideVersion);
    }

    bind() {
      if (this.bound) return;
      this.bound = true;
      this.form.addEventListener('input', e => this.onEdit(e));
      this.form.addEventListener('change', e => this.onEdit(e));

      const allBtn = this.$(this.config.ui.verifyAllButton);
      if (allBtn) allBtn.addEventListener('click', () => this.verifyAll({ focusFirstError: true }));

      this.form.addEventListener('click', e => {
        const b = e.target.closest('[data-gii-verify-section]');
        if (b) this.verifySection(b.getAttribute('data-gii-verify-section'), { focusFirstError: true });
      });

      const backupBtn = this.$(this.config.ui.backupButton);
      if (backupBtn) backupBtn.addEventListener('click', () => this.downloadBackup());

      const restoreBtn = this.$(this.config.ui.restoreButton);
      const restoreInput = this.$(this.config.ui.restoreInput);
      if (restoreBtn && restoreInput) restoreBtn.addEventListener('click', () => restoreInput.click());
      if (restoreInput) restoreInput.addEventListener('change', async () => {
        const file = restoreInput.files?.[0];
        if (file) await this.restoreBackupFile(file);
        restoreInput.value = '';
      });

      const resetBtn = this.$(this.config.ui.resetButton);
      if (resetBtn) resetBtn.addEventListener('click', () => {
        if (confirm('Se borrarán todas las respuestas y el historial de verificación de esta guía. ¿Continuar?')) this.reset();
      });

      const printBtn = this.$(this.config.ui.printButton);
      if (printBtn) printBtn.addEventListener('click', () => {
        this.saveLocal();
        this.preparePrintValues();
        window.print();
      });
      window.addEventListener('beforeprint', () => this.preparePrintValues());
      window.addEventListener('afterprint', () => this.removePrintValues());
    }

    onEdit(event) {
      const qEl = event.target.closest(this.config.questionSelector);
      if (qEl) {
        const id = qEl.getAttribute('data-gii-question');
        if (id && this.config.invalidateOnEdit && this.state.assessment[id] && ['correct', 'incorrect'].includes(this.state.assessment[id].status)) {
          this.state.assessment[id].status = 'edited';
          this.renderQuestion(id, this.config.messages.edited);
        }
      }
      this.refresh();
      this.scheduleSave();
    }

    evaluateQuestion(id) {
      const q = this.getQuestionConfig(id);
      const value = this.readQuestionValue(id);
      if (!this.isAnswered(id)) return { status: 'unanswered', correct: false, answered: false };
      if (q.type === 'manual') return { status: 'manual', correct: null, answered: true };
      if (typeof q.validator === 'function') {
        const res = q.validator({ value, answers: this.serializeAnswers(), state: this.state, question: q, engine: this });
        if (typeof res === 'boolean') return { status: res ? 'correct' : 'incorrect', correct: res, answered: true };
        if (res && typeof res === 'object') return { status: res.correct ? 'correct' : 'incorrect', correct: Boolean(res.correct), answered: true, ...res };
        return { status: 'incorrect', correct: false, answered: true };
      }
      const validator = validators[q.type];
      if (!validator) throw new Error(`Tipo de pregunta no soportado: ${q.type} (${id})`);
      const ok = validator(value, q);
      return { status: ok ? 'correct' : 'incorrect', correct: ok, answered: true };
    }

    verifyQuestion(id, opts = {}) {
      const q = this.getQuestionConfig(id);
      const result = this.evaluateQuestion(id);
      const previous = this.state.assessment[id] || { attempts: 0, wrongAttempts: 0, hintsShown: 0 };
      const next = { ...previous, status: result.status, lastCheckedAt: new Date().toISOString() };

      if (result.answered && q.type !== 'manual') {
        next.attempts += 1;
        if (!result.correct) next.wrongAttempts += 1;
      }

      let hint = result.hint || '';
      if (result.status === 'incorrect' && !hint && Array.isArray(q.hints) && q.hints.length) {
        const idx = Math.min(Math.max(next.wrongAttempts - 1, 0), q.hints.length - 1);
        hint = q.hints[idx] || '';
        next.hintsShown = Math.max(next.hintsShown || 0, idx + 1);
      }

      let reveal = '';
      const revealAfter = Number(q.revealAfter);
      if (result.status === 'incorrect' && q.revealAnswer && Number.isFinite(revealAfter) && revealAfter > 0 && next.wrongAttempts >= revealAfter) {
        reveal = q.revealText || this.formatExpectedAnswer(q);
      }

      next.message = result.message || this.messageForStatus(result.status, q);
      next.hint = hint;
      next.reveal = reveal;
      this.state.assessment[id] = next;
      this.state.answers[id] = this.readQuestionValue(id);
      this.renderQuestion(id);
      if (!opts.defer) {
        this.refresh();
        this.saveLocal();
        this.emit('verified', { id, result: clone(next), summary: this.getSummary() });
        if (opts.announce !== false) this.announce(`${id}: ${next.message}`);
      }
      return next;
    }

    verifySection(sectionId, opts = {}) {
      const section = this.$all(this.config.sectionSelector, this.form).find(s => s.getAttribute('data-gii-section') === sectionId);
      if (!section) return null;
      const ids = this.$all(this.config.questionSelector, section).map(el => el.getAttribute('data-gii-question')).filter(Boolean);
      ids.forEach(id => this.verifyQuestion(id, { announce: false, defer: true }));
      this.evaluateRules(ids);
      this.refresh();
      this.saveLocal();
      const summary = this.getSummary(ids);
      this.renderSummary(summary);
      this.announce(`Sección verificada: ${summary.correct} correctas, ${summary.incorrect} para revisar.`);
      if (opts.focusFirstError) this.focusFirstIssue(ids);
      return summary;
    }

    verifyAll(opts = {}) {
      const ids = this.questionElements().map(el => el.getAttribute('data-gii-question')).filter(Boolean);
      ids.forEach(id => this.verifyQuestion(id, { announce: false, defer: true }));
      this.evaluateRules(ids);
      this.refresh();
      this.saveLocal();
      const summary = this.getSummary(ids);
      this.renderSummary(summary);
      this.announce(`Guía verificada: ${summary.correct} correctas, ${summary.incorrect} para revisar, ${summary.manualAnswered} respuestas de revisión docente.`);
      if (opts.focusFirstError) this.focusFirstIssue(ids);
      return summary;
    }

    evaluateRules(questionIds) {
      const answers = this.serializeAnswers();
      (this.config.rules || []).forEach(rule => {
        if (!rule || !rule.id || typeof rule.check !== 'function') return;
        const deps = rule.dependsOn || [];
        if (questionIds && deps.length && !deps.some(id => questionIds.includes(id))) return;
        const raw = rule.check({ answers, state: this.state, engine: this, rule });
        const ok = typeof raw === 'boolean' ? raw : Boolean(raw?.ok);
        this.state.rules[rule.id] = {
          ok,
          message: raw?.message || rule.message || (ok ? 'Coherencia correcta.' : 'Revisa la coherencia entre estas respuestas.'),
          checkedAt: new Date().toISOString()
        };
        if (!ok) {
          deps.forEach(id => {
            const qState = this.state.assessment[id] || { attempts: 0, wrongAttempts: 0, hintsShown: 0 };
            qState.ruleWarning = this.state.rules[rule.id].message;
            this.state.assessment[id] = qState;
            this.renderQuestion(id);
          });
        } else {
          deps.forEach(id => {
            if (this.state.assessment[id]) delete this.state.assessment[id].ruleWarning;
            this.renderQuestion(id);
          });
        }
      });
    }

    messageForStatus(status, q) {
      const f = q.feedback || {};
      return f[status] || this.config.messages[status] || '';
    }

    formatExpectedAnswer(q) {
      const value = q.answer ?? q.accepted;
      if (Array.isArray(value)) return `Respuesta esperada: ${value.join(', ')}`;
      return value == null ? '' : `Respuesta esperada: ${value}`;
    }

    renderQuestion(id, overrideMessage) {
      const el = this.getQuestionElement(id);
      if (!el) return;
      [...el.classList].filter(c => c.startsWith('gii-status-')).forEach(c => el.classList.remove(c));
      const st = this.state.assessment[id];
      const status = st?.status || 'idle';
      el.classList.add(statusClass(status));
      el.setAttribute('data-gii-status', status);
      const fb = el.querySelector('[data-gii-feedback]');
      if (!fb) return;
      fb.innerHTML = '';
      const q = this.getQuestionConfig(id);
      const message = overrideMessage || st?.message || (status === 'idle' ? '' : this.messageForStatus(status, q));
      if (message) {
        const p = document.createElement('p');
        p.className = 'gii-feedback-message';
        p.textContent = message;
        fb.appendChild(p);
      }
      if (st?.hint) {
        const p = document.createElement('p');
        p.className = 'gii-feedback-hint';
        p.innerHTML = '<strong>Pista:</strong> ';
        p.appendChild(document.createTextNode(st.hint));
        fb.appendChild(p);
      }
      if (st?.ruleWarning) {
        const p = document.createElement('p');
        p.className = 'gii-feedback-rule';
        p.innerHTML = '<strong>Coherencia:</strong> ';
        p.appendChild(document.createTextNode(st.ruleWarning));
        fb.appendChild(p);
      }
      if (st?.reveal) {
        const p = document.createElement('p');
        p.className = 'gii-feedback-reveal';
        p.textContent = st.reveal;
        fb.appendChild(p);
      }
      if (st && (st.attempts || st.wrongAttempts)) {
        const meta = document.createElement('small');
        meta.className = 'gii-feedback-meta';
        meta.textContent = `Intentos de verificación: ${st.attempts || 0}`;
        fb.appendChild(meta);
      }
    }

    refresh() {
      this.state.answers = this.serializeAnswers();
      this.questionElements().forEach(el => {
        const id = el.getAttribute('data-gii-question');
        if (id) this.renderQuestion(id);
      });
      const summary = this.getSummary();
      this.renderProgress(summary);
      this.renderSummary(summary);
      return summary;
    }

    getSummary(ids = null) {
      const allIds = ids || this.questionElements().map(el => el.getAttribute('data-gii-question')).filter(Boolean);
      let answered = 0, correct = 0, incorrect = 0, manualAnswered = 0, manualTotal = 0, gradable = 0, verifiedGradable = 0, edited = 0;
      allIds.forEach(id => {
        const q = this.getQuestionConfig(id);
        const isAns = this.isAnswered(id);
        if (isAns) answered += 1;
        if (q.type === 'manual') {
          manualTotal += 1;
          if (isAns) manualAnswered += 1;
          return;
        }
        gradable += 1;
        const st = this.state.assessment[id]?.status;
        if (st === 'correct') { correct += 1; verifiedGradable += 1; }
        else if (st === 'incorrect') { incorrect += 1; verifiedGradable += 1; }
        else if (st === 'edited') edited += 1;
      });
      const total = allIds.length;
      return {
        total, answered, unanswered: total - answered,
        answeredPercent: total ? Math.round(answered / total * 100) : 0,
        gradable, verifiedGradable, correct, incorrect, edited,
        pendingVerification: Math.max(0, gradable - verifiedGradable),
        masteryPercent: gradable ? Math.round(correct / gradable * 100) : 0,
        manualTotal, manualAnswered
      };
    }

    renderProgress(s) {
      const set = (selector, fn) => { const el = this.$(selector); if (el) fn(el); };
      set(this.config.ui.answeredBar, el => el.style.width = `${s.answeredPercent}%`);
      set(this.config.ui.answeredPercent, el => el.textContent = `${s.answeredPercent}%`);
      set(this.config.ui.answeredCount, el => el.textContent = `${s.answered} de ${s.total}`);
      set(this.config.ui.masteryBar, el => el.style.width = `${s.masteryPercent}%`);
      set(this.config.ui.masteryPercent, el => el.textContent = `${s.masteryPercent}%`);
      set(this.config.ui.masteryCount, el => el.textContent = `${s.correct} de ${s.gradable}`);
    }

    renderSummary(s) {
      const el = this.$(this.config.ui.summary);
      if (!el) return;
      el.textContent = `${s.correct} correctas · ${s.incorrect} por revisar · ${s.pendingVerification} sin verificar · ${s.manualAnswered}/${s.manualTotal} respuestas abiertas completadas`;
    }

    focusFirstIssue(ids) {
      const target = (ids || []).find(id => ['incorrect', 'unanswered', 'edited'].includes(this.state.assessment[id]?.status || (this.isAnswered(id) ? '' : 'unanswered')));
      if (!target) return;
      const el = this.getQuestionElement(target);
      const control = el?.querySelector('input, select, textarea, button');
      (control || el)?.focus?.();
      el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }

    setSaveState(text) {
      const el = this.$(this.config.ui.saveState);
      if (el) el.textContent = text;
    }

    announce(text) {
      if (this.liveRegion) this.liveRegion.textContent = text;
    }

    emit(name, detail) {
      if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent(`gii:${name}`, { detail }));
    }

    exportState() {
      this.state.answers = this.serializeAnswers();
      this.state.savedAt = new Date().toISOString();
      return clone(this.state);
    }

    downloadBackup(filename) {
      const state = this.exportState();
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename || `Respaldo_${this.config.guideId}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    async restoreBackupFile(file) {
      try {
        const parsed = JSON.parse(await file.text());
        if (!this.isCompatibleState(parsed)) throw new Error(this.config.messages.incompatibleBackup);
        this.state = parsed;
        this.hydrateAnswers(parsed.answers || {});
        this.refresh();
        this.saveLocal();
        this.announce(this.config.messages.restored);
        return true;
      } catch (err) {
        alert(`No fue posible restaurar el archivo: ${err.message}`);
        return false;
      }
    }

    reset() {
      this.form.reset();
      this.state = createState(this.config);
      try { localStorage.removeItem(this.config.storageKey); } catch (_) {}
      this.questionElements().forEach(el => {
        el.removeAttribute('data-gii-status');
        [...el.classList].filter(c => c.startsWith('gii-status-')).forEach(c => el.classList.remove(c));
        const fb = el.querySelector('[data-gii-feedback]');
        if (fb) fb.innerHTML = '';
      });
      this.refresh();
      this.setSaveState(this.config.messages.reset);
      this.emit('reset', this.getSummary());
    }

    preparePrintValues() {
      this.removePrintValues();
      this.$all('input[name], select[name], textarea[name]', this.form).forEach(el => {
        if (['radio', 'checkbox', 'button', 'file', 'hidden'].includes(el.type)) return;
        const cloneEl = document.createElement('div');
        cloneEl.className = 'gii-print-value';
        cloneEl.textContent = el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent || 'Sin respuesta') : (String(el.value || '').trim() || 'Sin respuesta');
        el.classList.add('gii-has-print');
        el.insertAdjacentElement('afterend', cloneEl);
      });
    }

    removePrintValues() {
      this.$all('.gii-print-value').forEach(el => el.remove());
      this.$all('.gii-has-print').forEach(el => el.classList.remove('gii-has-print'));
    }
  }

  function init(config) { return new Engine(config).init(); }

  return {
    version: ENGINE_VERSION,
    Engine,
    init,
    validators,
    normalizeText,
    parseNumber,
    arrayEqual
  };
});
