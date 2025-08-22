'use strict';

// Utilidades de UI -----------------------------------------------------------
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

function toast(mensagem, tipo = 'info') {
  const el = $('#toast');
  if (!el) return;
  el.textContent = mensagem;
  el.style.borderColor = tipo === 'erro' ? 'rgba(255,0,0,0.35)' : 'var(--borda)';
  el.classList.add('visivel');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('visivel'), 2800);
}

// Partículas de fundo --------------------------------------------------------
(function iniciarParticulas() {
  const canvas = document.getElementById('bg-particulas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = canvas.width = window.innerWidth;
  let h = canvas.height = window.innerHeight;
  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const particulas = Array.from({ length: 60 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.6,
    vy: (Math.random() - 0.5) * 0.6,
    r: 1 + Math.random() * 2
  }));

  function quadro() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(124,77,255,0.6)';
    particulas.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    // linhas
    ctx.strokeStyle = 'rgba(124,77,255,0.15)';
    for (let i = 0; i < particulas.length; i++) {
      for (let j = i + 1; j < particulas.length; j++) {
        const a = particulas[i], b = particulas[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 130) {
          ctx.globalAlpha = 1 - d / 130;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
    requestAnimationFrame(quadro);
  }
  quadro();
})();

// Persistência ---------------------------------------------------------------
const CHAVE_DB = 'bf_evolucion_usuarios_v1';
const CHAVE_SESSAO = 'bf_evolucion_sessao_v1';

function lerDB() {
  try { return JSON.parse(localStorage.getItem(CHAVE_DB)) || { usuarios: [] }; }
  catch { return { usuarios: [] }; }
}

function salvarDB(db) {
  localStorage.setItem(CHAVE_DB, JSON.stringify(db));
}

function setSessao(id) {
  localStorage.setItem(CHAVE_SESSAO, JSON.stringify({ id, em: Date.now() }));
}

function limparSessao() {
  localStorage.removeItem(CHAVE_SESSAO);
}

function lerSessao() {
  try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO)); }
  catch { return null; }
}

// Criptografia ---------------------------------------------------------------
async function sha256Hex(texto) {
  const enc = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function gerarIdUnico() {
  const rand = crypto.getRandomValues(new Uint8Array(16));
  const partes = Array.from(rand).map(b => b.toString(16).padStart(2, '0')).join('');
  const carimbo = Date.now().toString(36);
  return `bf_${carimbo}_${partes.slice(0, 12)}`;
}

// Validação ------------------------------------------------------------------
function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validarSenha(s) {
  return typeof s === 'string' && s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);
}

function setErro(campo, msg) {
  const alvo = document.querySelector(`small[data-erro="${campo}"]`);
  if (alvo) alvo.textContent = msg || '';
}

function limparErros() {
  $$('.erro').forEach(e => e.textContent = '');
}

function limparFormularios() {
  const ids = ['#login-id', '#login-senha', '#rec-email', '#cad-email', '#cad-nome', '#cad-senha'];
  ids.forEach(sel => { const el = $(sel); if (el) el.value = ''; });
  const pos = $('#pos-cadastro');
  if (pos && !pos.classList.contains('oculto')) pos.classList.add('oculto');
  limparErros();
}

// Fluxo de cadastro ----------------------------------------------------------
$('#form-cadastro')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  limparErros();
  const email = $('#cad-email').value.trim().toLowerCase();
  const nome = $('#cad-nome').value.trim();
  const senha = $('#cad-senha').value;

  if (!validarEmail(email)) { setErro('email', 'E-mail inválido'); return; }
  if (!nome) { setErro('nome', 'Informe seu nome'); return; }
  if (!validarSenha(senha)) { setErro('senha', 'Senha fraca. Use 8+ caracteres com letras e números.'); return; }

  const db = lerDB();
  if (db.usuarios.some(u => u.email === email)) { setErro('email', 'Este e-mail já está cadastrado'); return; }

  const id = gerarIdUnico();
  const senhaHash = await sha256Hex(senha);
  const novoUsuario = {
    id,
    email,
    nome,
    senhaHash,
    criadoEm: new Date().toISOString()
  };
  db.usuarios.push(novoUsuario);
  salvarDB(db);

  $('#id-gerado').textContent = id;
  $('#pos-cadastro').classList.remove('oculto');
  toast('Conta criada! Seu ID foi gerado.', 'ok');
});

// Copiar ID após cadastro
$('#copiar-id')?.addEventListener('click', async () => {
  const id = $('#id-gerado').textContent.trim();
  if (!id) return;
  await navigator.clipboard.writeText(id);
  toast('ID copiado!');
});

// Mudar para aba login ao clicar
$('[data-mudar-aba="#aba-entrar"]')?.addEventListener('click', () => selecionarAba('#aba-entrar'));

// Login ----------------------------------------------------------------------
$('#form-login')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  limparErros();
  const id = $('#login-id').value.trim();
  const senha = $('#login-senha').value;
  if (!id) { setErro('login-id', 'Informe seu ID'); return; }
  if (!senha) { setErro('login-senha', 'Informe sua senha'); return; }

  const db = lerDB();
  const usuario = db.usuarios.find(u => u.id === id);
  if (!usuario) { setErro('login-id', 'ID não encontrado'); return; }

  const senhaHash = await sha256Hex(senha);
  if (senhaHash !== usuario.senhaHash) { setErro('login-senha', 'Senha incorreta'); return; }

  setSessao(usuario.id);
  abrirPainel(usuario);
  toast('Login realizado com sucesso!');
});

// Recuperar ID pelo e-mail ---------------------------------------------------
$('#btn-recuperar')?.addEventListener('click', () => {
  const email = $('#rec-email').value.trim().toLowerCase();
  if (!validarEmail(email)) { toast('Informe um e-mail válido', 'erro'); return; }
  const db = lerDB();
  const usuario = db.usuarios.find(u => u.email === email);
  if (!usuario) { toast('E-mail não encontrado', 'erro'); return; }
  $('#login-id').value = usuario.id;
  toast('ID preenchido a partir do seu e-mail.');
});

// Painel ---------------------------------------------------------------------
function abrirPainel(usuario) {
  $('#painel').classList.remove('oculto');
  $('.cartao').classList.add('oculto');
  $('#usuario-nome').textContent = usuario.nome.split(' ')[0];
  $('#info-id').textContent = usuario.id;
  $('#info-email').textContent = usuario.email;
  $('#info-nome').textContent = usuario.nome;
  $('#info-criado').textContent = new Date(usuario.criadoEm).toLocaleString('pt-BR');
}

function fecharPainel() {
  $('#painel').classList.add('oculto');
  $('.cartao').classList.remove('oculto');
}

$('#btn-sair')?.addEventListener('click', () => {
  limparSessao();
  fecharPainel();
  limparFormularios();
  toast('Você saiu da sua conta.');
});

// Copiar ID do painel
$('#copiar-id-painel')?.addEventListener('click', async () => {
  const id = $('#info-id').textContent.trim();
  if (!id) return;
  await navigator.clipboard.writeText(id);
  toast('ID copiado!');
});

// Redefinir senha ------------------------------------------------------------
$('#btn-redefinir')?.addEventListener('click', async () => {
  const id = $('#info-id').textContent.trim();
  if (!id) return;
  const nova = prompt('Digite a nova senha (mínimo 8 caracteres):');
  if (!nova) return;
  if (!validarSenha(nova)) { toast('Senha fraca. Use 8+ caracteres com letras e números.', 'erro'); return; }
  const db = lerDB();
  const usuario = db.usuarios.find(u => u.id === id);
  if (!usuario) { toast('Usuário não encontrado', 'erro'); return; }
  usuario.senhaHash = await sha256Hex(nova);
  salvarDB(db);
  toast('Senha redefinida com sucesso!');
});

// Abas -----------------------------------------------------------------------
$$('.aba').forEach(btn => btn.addEventListener('click', () => {
  selecionarAba(btn.dataset.alvo);
}));

function selecionarAba(seletor) {
  $$('.aba').forEach(b => b.classList.toggle('ativa', b.dataset.alvo === seletor));
  $$('.conteudo-aba').forEach(sec => sec.classList.toggle('ativa', `#${sec.id}` === seletor));
}

// Mostrar/ocultar senha ------------------------------------------------------
$$('.toggle-senha').forEach(btn => btn.addEventListener('click', () => {
  const input = btn.previousElementSibling;
  if (!input) return;
  const tipo = input.getAttribute('type') === 'password' ? 'text' : 'password';
  input.setAttribute('type', tipo);
}));

// Restaurar sessão se existir ------------------------------------------------
(function restaurarSessao() {
  const s = lerSessao();
  if (!s) return;
  const db = lerDB();
  const usuario = db.usuarios.find(u => u.id === s.id);
  if (usuario) abrirPainel(usuario);
})(); 