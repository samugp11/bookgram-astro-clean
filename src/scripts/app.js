import { API, PROFILE_DATA } from '../data/api.js';

/* ============================================
   STATE MANAGEMENT (localStorage)
   ============================================ */
const State = {
    get library() {
        try { return JSON.parse(localStorage.getItem('bg_library') || '[]'); } catch { return []; }
    },
    set library(val) { localStorage.setItem('bg_library', JSON.stringify(val)); },
    get profile() {
        const saved = localStorage.getItem('bg_profile');
        return saved ? { ...PROFILE_DATA.currentUser, ...JSON.parse(saved) } : { ...PROFILE_DATA.currentUser };
    },
    set profile(val) { localStorage.setItem('bg_profile', JSON.stringify(val)); },
    get theme() { return localStorage.getItem('bg_theme') || 'light'; },
    set theme(val) { localStorage.setItem('bg_theme', val); }
};

// Library helpers
function getLibrary() { return State.library; }
function addToLibrary(bookId, status = 'pending') {
    const lib = getLibrary();
    const exists = lib.find(b => b.id === bookId);
    if (exists) { exists.status = status; } else { lib.push({ id: bookId, status, progress: 0, addedAt: Date.now() }); }
    State.library = lib;
    updateLibraryStats();
}
function removeFromLibrary(bookId) {
    State.library = getLibrary().filter(b => b.id !== bookId);
    updateLibraryStats();
    renderLibrary(currentLibraryTab);
}
function isInLibrary(bookId) { return getLibrary().some(b => b.id === bookId); }
function getBookStatus(bookId) { const b = getLibrary().find(b => b.id === bookId); return b ? b.status : null; }

let currentLibraryTab = 'all';

function updateLibraryStats() {
    const lib = getLibrary();
    const read = lib.filter(b => b.status === 'read').length;
    const reading = lib.filter(b => b.status === 'reading').length;
    const pending = lib.filter(b => b.status === 'pending').length;
    const fav = lib.filter(b => b.status === 'favorites').length;
    const el = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    el('statRead', read); el('statReading', reading); el('statPending', pending); el('statFav', fav);

    // Goal bar
    const profile = State.profile;
    const total = lib.length;
    const goal = profile.goalBooks || 52;
    const pct = Math.min(100, Math.round((total / goal) * 100));
    const fill = document.getElementById('goalFill');
    const num = document.getElementById('goalNum');
    const sub = document.getElementById('goalSubtitle');
    if (fill) fill.style.width = pct + '%';
    if (num) num.textContent = pct + '%';
    if (sub) sub.textContent = `Llevas ${total} de ${goal} libros este año. ${pct >= 100 ? '¡Meta alcanzada! 🎉' : '¡Sigue así!'}`;
}

/* ============================================
   SPA ROUTER
   ============================================ */
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById('page-' + page);
    if (target) target.classList.add('active');
    document.querySelectorAll('.navbar__link').forEach(l => l.classList.toggle('active', l.dataset.page === page));
    document.querySelectorAll('.mobile-menu__link').forEach(l => l.classList.toggle('active', l.dataset.page === page));
    closeMobile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    history.pushState({ page }, '', '#' + page);
    const titles = { home:'BookGram - Tu Catálogo de Libros Online', catalog:'Catálogo - BookGram', library:'Mi Biblioteca - BookGram', blog:'Blog - BookGram', community:'Comunidad - BookGram', contact:'Contacto - BookGram' };
    document.title = titles[page] || titles.home;
    if (page === 'library') { updateLibraryStats(); renderLibrary(currentLibraryTab); }
}
window.addEventListener('popstate', (e) => navigateTo(e.state?.page || 'home'));

/* ============================================
   THEME
   ============================================ */
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    const settingToggle = document.getElementById('settingDarkMode');
    if (settingToggle) settingToggle.checked = theme === 'dark';
}
function toggleTheme() {
    const next = State.theme === 'dark' ? 'light' : 'dark';
    State.theme = next;
    applyTheme(next);
}
function toggleThemeFromSettings(el) {
    const next = el.checked ? 'dark' : 'light';
    State.theme = next;
    applyTheme(next);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = next === 'dark' ? '☀️' : '🌙';
}

/* ============================================
   RENDER FUNCTIONS
   ============================================ */
function renderTrendingBooks() {
    const container = document.getElementById('trendingScroll');
    if (!container) return;
    container.innerHTML = API.books.slice(0, 8).map(book => `
        <article class="book-card" onclick="openBookModal(${book.id})" aria-label="${book.title}">
            <div class="book-card__cover">
                <img src="${book.img}" alt="${book.title}" loading="lazy" width="220" height="310">
                <div class="book-card__overlay"><button class="btn btn--primary btn--sm">Ver detalles</button></div>
            </div>
            <h3 class="book-card__title">${book.title}</h3>
            <p class="book-card__author">${book.author}</p>
            <div class="book-card__meta">
                <span class="stars">★</span>
                <span style="font-size:0.85rem;font-weight:600;color:var(--gray-700);">${book.rating}</span>
                <span style="font-size:0.8rem;color:var(--gray-400);">· ${book.price}</span>
            </div>
        </article>`).join('');
}

function renderCatalog(books) {
    const grid = document.getElementById('catalogGrid');
    if (!grid) return;
    if (!books.length) { grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--gray-400);padding:3rem;font-size:1.1rem;">📭 No se encontraron libros</p>'; return; }
    grid.innerHTML = books.map(book => {
        const inLib = isInLibrary(book.id);
        const status = getBookStatus(book.id);
        const statusIcon = status === 'read' ? '✅' : status === 'reading' ? '📖' : status === 'favorites' ? '❤️' : status === 'pending' ? '🔖' : '♡';
        return `
        <article class="book-card-full" onclick="openBookModal(${book.id})">
            <div class="book-card-full__cover">
                <img src="${book.img}" alt="${book.title}" loading="lazy" width="200" height="280">
                <span class="book-card-full__badge badge badge--primary">${book.badge}</span>
                <button class="book-card-full__fav ${inLib ? 'active' : ''}" onclick="event.stopPropagation();quickAddLibrary(${book.id},this)" aria-label="Favorito">${statusIcon}</button>
            </div>
            <div class="book-card-full__info">
                <h3 class="book-card-full__title">${book.title}</h3>
                <p class="book-card-full__author">${book.author}</p>
                <div class="book-card-full__footer">
                    <span class="book-card-full__price">${book.price}</span>
                    <div class="stars" style="font-size:0.8rem;">★ ${book.rating}</div>
                </div>
            </div>
        </article>`}).join('');
}

function renderBlog() {
    const grid = document.getElementById('blogGrid');
    if (!grid) return;
    grid.innerHTML = API.blogPosts.map(post => `
        <article class="blog-card" onclick="showToast('📖 Artículo completo próximamente')">
            <div class="blog-card__img"><img src="${post.img}" alt="${post.title}" loading="lazy" width="600" height="400"></div>
            <div class="blog-card__content">
                <span class="blog-card__tag badge ${post.tagClass}">${post.tag}</span>
                <h3 class="blog-card__title">${post.title}</h3>
                <p class="blog-card__excerpt">${post.excerpt}</p>
                <div class="blog-card__footer">
                    <div class="blog-card__author">
                        <div class="blog-card__author-avatar"><img src="${post.avatar}" alt="${post.author}" loading="lazy" width="32" height="32"></div>
                        <span class="blog-card__author-name">${post.author}</span>
                    </div>
                    <span class="blog-card__read-time">${post.readTime}</span>
                </div>
            </div>
        </article>`).join('');
}

function renderUsers() {
    const grid = document.getElementById('usersGrid');
    if (!grid) return;
    grid.innerHTML = API.users.map(user => `
        <article class="user-card">
            <div class="user-card__header">
                <div class="user-card__avatar" onclick="openProfile(${user.id})"><img src="${user.avatar}" alt="${user.name}" loading="lazy" width="56" height="56"></div>
                <div>
                    <h3 class="user-card__name" onclick="openProfile(${user.id})">${user.name}</h3>
                    <p class="user-card__username">${user.username}</p>
                    <span class="user-card__level badge ${user.levelClass}">${user.level}</span>
                </div>
            </div>
            <div class="user-card__stats">
                <div class="user-card__stat"><div class="user-card__stat-num">${user.booksRead}</div><div class="user-card__stat-label">Libros</div></div>
                <div class="user-card__stat"><div class="user-card__stat-num">${user.reviews}</div><div class="user-card__stat-label">Reseñas</div></div>
                <div class="user-card__stat"><div class="user-card__stat-num">${user.followers}</div><div class="user-card__stat-label">Seguidores</div></div>
            </div>
            <div class="user-card__books">
                ${user.books.map(b => `<div class="user-card__book-thumb"><img src="${b}" alt="Libro" loading="lazy" width="44" height="62"></div>`).join('')}
                <div class="user-card__book-more">+${user.booksRead - 3}</div>
            </div>
            <div class="user-card__footer">
                <button class="btn btn--primary btn--sm" style="flex:1" onclick="showToast('Siguiendo a ${user.name} ✅')">Seguir</button>
                <button class="btn btn--secondary btn--sm" onclick="openProfile(${user.id})">Perfil</button>
            </div>
        </article>`).join('');
}

function renderActivity() {
    const feed = document.getElementById('activityFeed');
    if (!feed) return;
    feed.innerHTML = API.activities.map(act => `
        <div class="activity-item">
            <div class="activity-item__avatar"><img src="${act.avatar}" alt="${act.user}" loading="lazy" width="44" height="44"></div>
            <div class="activity-item__content">
                <p class="activity-item__text"><strong>${act.user}</strong> ${act.action} <em>${act.book}</em> ${act.rating}</p>
                <p class="activity-item__time">${act.time}</p>
                <div class="activity-item__book">
                    <div class="activity-item__book-thumb"><img src="${act.bookImg}" alt="${act.book}" loading="lazy" width="32" height="44"></div>
                    <div><div class="activity-item__book-title">${act.book}</div><div class="activity-item__book-author">${act.bookAuthor}</div></div>
                </div>
            </div>
        </div>`).join('');
}

function renderChallenges() {
    const grid = document.getElementById('challengesGrid');
    if (!grid) return;
    grid.innerHTML = API.challenges.map(ch => `
        <article class="challenge-card">
            <div class="challenge-card__header"><span class="challenge-card__icon">${ch.icon}</span><span class="badge ${ch.badgeClass}">${ch.badgeText}</span></div>
            <h3 class="challenge-card__title">${ch.title}</h3>
            <p class="challenge-card__desc">${ch.desc}</p>
            <div class="challenge-card__progress">
                <div class="challenge-card__progress-bar"><div class="challenge-card__progress-fill challenge-card__progress-fill${ch.colorClass}" style="width:${ch.progress}%"></div></div>
                <div class="challenge-card__progress-text"><span>${ch.current}</span><span>${ch.goal}</span></div>
            </div>
            <div class="challenge-card__participants">
                ${ch.participants.map(p => `<div class="challenge-card__participant-avatar"><img src="${p}" alt="Participante" loading="lazy" width="28" height="28"></div>`).join('')}
                <span class="challenge-card__participant-count">${ch.participantCount}</span>
            </div>
        </article>`).join('');
}

function renderClubs() {
    const grid = document.getElementById('clubsGrid');
    if (!grid) return;
    grid.innerHTML = API.clubs.map(club => `
        <article class="user-card">
            <div class="user-card__header">
                <div class="user-card__avatar" style="display:flex;align-items:center;justify-content:center;background:var(--gray-100);font-size:1.6rem;border:none;">${club.icon}</div>
                <div>
                    <h3 class="user-card__name">${club.name}</h3>
                    <p class="user-card__username">${club.desc}</p>
                    <span class="badge ${club.color}">${club.members} miembros</span>
                </div>
            </div>
            <div class="user-card__footer" style="margin-top:auto;">
                <button class="btn btn--primary btn--sm" style="flex:1" onclick="showToast('Te has unido a ${club.name} 🎉')">Unirse</button>
                <button class="btn btn--secondary btn--sm" onclick="showToast('Detalles del club')">Info</button>
            </div>
        </article>`).join('');
}

/* ============================================
   LIBRARY RENDER
   ============================================ */
function renderLibrary(tab = 'all') {
    currentLibraryTab = tab;
    const grid = document.getElementById('libraryGrid');
    if (!grid) return;
    const lib = getLibrary();
    let filtered = lib;
    if (tab !== 'all') filtered = lib.filter(b => b.status === tab);

    if (!filtered.length) {
        const msgs = {
            all: { icon:'📚', text:'Tu biblioteca está vacía', sub:'Explora el catálogo y añade tu primer libro' },
            read: { icon:'✅', text:'No has marcado libros como leídos', sub:'Cuando termines un libro, márcalo aquí' },
            reading: { icon:'📖', text:'No estás leyendo ningún libro', sub:'¡Empieza a leer algo hoy!' },
            pending: { icon:'🔖', text:'Sin libros pendientes', sub:'Guarda libros que quieras leer próximamente' },
            favorites: { icon:'❤️', text:'Sin favoritos aún', sub:'Marca como favorito los libros que más te gusten' }
        };
        const m = msgs[tab] || msgs.all;
        grid.innerHTML = `<div class="library-empty" style="grid-column:1/-1">
            <div class="library-empty__icon">${m.icon}</div>
            <p class="library-empty__text">${m.text}</p>
            <p class="library-empty__sub">${m.sub}</p>
            <button class="btn btn--primary" onclick="navigateTo('catalog')">➕ Ir al catálogo</button>
        </div>`;
        return;
    }

    const statusLabels = { read:'✅ Leído', reading:'📖 Leyendo', pending:'🔖 Pendiente', favorites:'❤️ Favorito' };
    const statusColors = { read:'badge--success', reading:'badge--info', pending:'badge--warning', favorites:'badge--primary' };

    grid.innerHTML = filtered.map(entry => {
        const book = API.books.find(b => b.id === entry.id);
        if (!book) return '';
        const progress = entry.progress || (entry.status === 'read' ? 100 : entry.status === 'reading' ? Math.floor(Math.random() * 60) + 10 : 0);
        return `
        <article class="library-book" onclick="openBookModal(${book.id})">
            <div class="library-book__cover">
                <img src="${book.img}" alt="${book.title}" loading="lazy" width="180" height="240">
                <span class="library-book__status badge ${statusColors[entry.status]}">${statusLabels[entry.status]}</span>
                <button class="library-book__remove" onclick="event.stopPropagation();confirmRemove(${book.id})" title="Eliminar de biblioteca">✕</button>
            </div>
            <div class="library-book__info">
                <div class="library-book__title">${book.title}</div>
                <div class="library-book__author">${book.author}</div>
                ${entry.status === 'reading' ? `
                <div class="library-progress">
                    <div class="library-progress__bar"><div class="library-progress__fill" style="width:${progress}%"></div></div>
                    <div class="library-progress__text">${progress}% completado</div>
                </div>` : ''}
            </div>
        </article>`;
    }).join('');
}

function switchLibraryTab(tab, btn) {
    document.querySelectorAll('.library-tab').forEach(t => t.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderLibrary(tab);
}

function confirmRemove(bookId) {
    const book = API.books.find(b => b.id === bookId);
    if (confirm(`¿Eliminar "${book?.title}" de tu biblioteca?`)) {
        removeFromLibrary(bookId);
        showToast('🗑️ Libro eliminado de tu biblioteca');
        renderCatalog(getFilteredBooks());
    }
}

function getFilteredBooks() {
    const search = document.getElementById('catalogSearch')?.value?.toLowerCase() || '';
    const genre = document.getElementById('catalogGenre')?.value || '';
    const sort = document.getElementById('catalogSort')?.value || 'popular';
    let filtered = [...API.books];
    if (search) filtered = filtered.filter(b => b.title.toLowerCase().includes(search) || b.author.toLowerCase().includes(search));
    if (genre) filtered = filtered.filter(b => b.genre === genre);
    switch (sort) {
        case 'rating': filtered.sort((a,b) => b.rating - a.rating); break;
        case 'recent': filtered.sort((a,b) => b.year - a.year); break;
        case 'title': filtered.sort((a,b) => a.title.localeCompare(b.title)); break;
    }
    return filtered;
}

function quickAddLibrary(bookId, btn) {
    if (isInLibrary(bookId)) {
        removeFromLibrary(bookId);
        btn.innerHTML = '♡';
        btn.classList.remove('active');
        showToast('📕 Eliminado de tu biblioteca');
    } else {
        showLibraryAddMenu(bookId, btn);
    }
}

function showLibraryAddMenu(bookId, btn) {
    // Remove existing menu
    document.querySelector('.lib-add-menu')?.remove();
    const menu = document.createElement('div');
    menu.className = 'lib-add-menu';
    menu.style.cssText = 'position:fixed;background:var(--white);border:1px solid var(--gray-200);border-radius:var(--radius-md);box-shadow:var(--shadow-xl);z-index:9999;min-width:170px;overflow:hidden;';
    const rect = btn.getBoundingClientRect();
    menu.style.top = (rect.bottom + 8) + 'px';
    menu.style.right = (window.innerWidth - rect.right) + 'px';
    const options = [
        { status:'reading', label:'📖 Estoy leyendo' },
        { status:'read', label:'✅ Ya lo leí' },
        { status:'pending', label:'🔖 Quiero leerlo' },
        { status:'favorites', label:'❤️ Favorito' },
    ];
    options.forEach(opt => {
        const item = document.createElement('button');
        item.style.cssText = 'display:block;width:100%;padding:0.65rem 1rem;text-align:left;font-size:0.88rem;font-weight:500;color:var(--gray-700);transition:background 0.15s;border:none;background:none;cursor:pointer;';
        item.textContent = opt.label;
        item.onmouseover = () => item.style.background = 'var(--gray-50)';
        item.onmouseout = () => item.style.background = 'none';
        item.onclick = () => {
            addToLibrary(bookId, opt.status);
            btn.innerHTML = opt.status === 'favorites' ? '❤️' : opt.status === 'read' ? '✅' : opt.status === 'reading' ? '📖' : '🔖';
            btn.classList.add('active');
            showToast(`${opt.label.split(' ')[0]} Añadido a tu biblioteca`);
            menu.remove();
            renderLibrary(currentLibraryTab);
        };
        menu.appendChild(item);
    });
    document.body.appendChild(menu);
    setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }), 100);
}

/* ============================================
   PROFILE SYSTEM
   ============================================ */
function openProfile(userId) {
    const isCurrentUser = userId === 0;
    const base = isCurrentUser ? State.profile : API.users.find(u => u.id === userId);
    const ext = isCurrentUser ? {} : (PROFILE_DATA.extended[userId] || {});

    const name = base.name;
    const username = base.username;
    const avatar = base.avatar || State.profile.avatar;
    const level = base.level;
    const levelClass = base.levelClass;
    const bio = isCurrentUser ? (State.profile.bio || PROFILE_DATA.currentUser.bio) : (ext.bio || 'Sin biografía.');
    const booksRead = isCurrentUser ? getLibrary().length || base.booksRead : base.booksRead;
    const reviews = base.reviews;
    const followers = base.followers;
    const following = isCurrentUser ? (State.profile.following || PROFILE_DATA.currentUser.following) : (ext.following || 0);
    const recentBookIds = isCurrentUser ? PROFILE_DATA.currentUser.recentBooks : (ext.recentBooks || [0,1,2,3,4]);
    const badges = isCurrentUser ? PROFILE_DATA.currentUser.badges : (ext.badges || []);
    const genres = isCurrentUser ? PROFILE_DATA.currentUser.genres : (ext.genres || []);
    const booksGoal = isCurrentUser ? (State.profile.goalBooks || 52) : 52;
    const booksYear = isCurrentUser ? getLibrary().length || booksRead : booksRead;
    const progressPct = Math.round((booksYear / booksGoal) * 100);

    const recentBooksHTML = recentBookIds.map(idx => {
        const book = API.books[idx];
        if (!book) return '';
        return `<div class="profile-book-item" onclick="closeProfileModal();openBookModal(${book.id})">
            <div class="profile-book-item__thumb"><img src="${book.img}" alt="${book.title}" loading="lazy" width="38" height="54"></div>
            <div><div class="profile-book-item__title">${book.title}</div><div class="profile-book-item__author">${book.author}</div></div>
            <span class="profile-book-item__stars">★ ${book.rating}</span>
        </div>`;
    }).join('');

    const badgesHTML = badges.map(b => `<div class="profile-badge-item"><span class="profile-badge-item__icon">${b.icon}</span><span class="profile-badge-item__name">${b.name}</span></div>`).join('');
    const genresHTML = genres.map(g => `<div class="profile-progress-item"><div class="profile-progress-item__header"><span class="profile-progress-item__label">${g.label}</span><span class="profile-progress-item__value">${g.pct}%</span></div><div class="profile-progress-item__bar"><div class="profile-progress-item__fill" style="width:${g.pct}%"></div></div></div>`).join('');

    const actionsHTML = isCurrentUser
        ? `<button class="btn btn--primary btn--sm" onclick="openEditProfile()">✏️ Editar perfil</button>
           <button class="btn btn--secondary btn--sm" onclick="openSettings()">⚙️ Config.</button>`
        : `<button class="btn btn--primary btn--sm" onclick="showToast('Siguiendo a ${name} ✅')">Seguir</button>
           <button class="btn btn--secondary btn--sm" onclick="showToast('Mensaje enviado a ${name} 💬')">💬 Mensaje</button>`;

    const avatarClick = isCurrentUser ? 'onclick="openEditProfile()"' : '';

    document.getElementById('profileModalBody').innerHTML = `
        <div class="profile-cover"><div class="profile-cover__pattern"></div></div>
        <div class="profile-header">
            <div class="profile-header__avatar-wrap">
                <div class="profile-header__avatar" ${avatarClick} title="${isCurrentUser ? 'Cambiar avatar' : ''}">
                    <img src="${avatar}" alt="${name}" loading="lazy" width="104" height="104" id="profileAvatarImg">
                    ${isCurrentUser ? '<div class="profile-header__avatar-overlay">📷<br>Cambiar</div>' : ''}
                </div>
                <span class="profile-header__online" title="En línea"></span>
            </div>
            <div class="profile-header__info">
                <div>
                    <h2 class="profile-header__name" id="profileModalTitle">${name}</h2>
                    <p class="profile-header__username">${username} · <span class="badge ${levelClass}">${level}</span></p>
                    <p class="profile-header__bio">${bio}</p>
                </div>
                <div class="profile-header__actions">${actionsHTML}</div>
            </div>
        </div>
        <div class="profile-stats-row">
            <div class="profile-stat"><div class="profile-stat__number">${booksRead}</div><div class="profile-stat__label">Libros</div></div>
            <div class="profile-stat"><div class="profile-stat__number">${reviews}</div><div class="profile-stat__label">Reseñas</div></div>
            <div class="profile-stat"><div class="profile-stat__number">${followers}</div><div class="profile-stat__label">Seguidores</div></div>
            <div class="profile-stat"><div class="profile-stat__number">${following}</div><div class="profile-stat__label">Siguiendo</div></div>
            <div class="profile-stat"><div class="profile-stat__number">${progressPct}%</div><div class="profile-stat__label">Meta ${booksYear}/${booksGoal}</div></div>
        </div>
        <div class="profile-body">
            <div><p class="profile-section-title">📚 Lecturas recientes</p><div class="profile-books-list">${recentBooksHTML}</div></div>
            <div>
                <p class="profile-section-title">🏅 Logros</p>
                <div class="profile-badges" style="margin-bottom:var(--space-xl)">${badgesHTML}</div>
                <p class="profile-section-title">📊 Géneros favoritos</p>
                <div class="profile-progress-list">${genresHTML}</div>
            </div>
        </div>`;

    document.getElementById('profileModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeProfileModal() {
    document.getElementById('profileModal').classList.remove('show');
    document.body.style.overflow = '';
}

/* ============================================
   EDIT PROFILE
   ============================================ */
function openEditProfile() {
    const profile = State.profile;
    closeProfileModal();
    const el = (id, v) => { const e = document.getElementById(id); if (e) e.value = v || ''; };
    el('editName', profile.name);
    el('editUsername', profile.username);
    el('editBio', profile.bio);
    el('editGoal', profile.goalBooks || 52);
    const preview = document.getElementById('editAvatarPreview');
    if (preview) preview.src = profile.avatar;
    // Mark selected avatar
    document.querySelectorAll('.avatar-option').forEach(opt => {
        const img = opt.querySelector('img');
        if (img && profile.avatar && img.src.includes(profile.avatar.split('?')[0].split('/').pop().split('&')[0])) opt.classList.add('selected');
        else opt.classList.remove('selected');
    });
    document.getElementById('editProfileModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeEditProfile() {
    document.getElementById('editProfileModal').classList.remove('show');
    document.body.style.overflow = '';
}

function selectAvatar(el, url) {
    document.querySelectorAll('.avatar-option').forEach(o => o.classList.remove('selected'));
    el.classList.add('selected');
    const preview = document.getElementById('editAvatarPreview');
    if (preview) preview.src = url;
    el.dataset.selectedUrl = url;
}

function saveProfile() {
    const name = document.getElementById('editName')?.value?.trim();
    const username = document.getElementById('editUsername')?.value?.trim();
    const bio = document.getElementById('editBio')?.value?.trim();
    const goalInput = document.getElementById('editGoal')?.value;
    const goal = parseInt(goalInput) || 52;
    const selectedOption = document.querySelector('.avatar-option.selected');
    const newAvatar = selectedOption?.dataset?.selectedUrl || selectedOption?.querySelector('img')?.src?.replace('w=100&h=100', 'w=200&h=200') || State.profile.avatar;

    if (!name) { showToast('⚠️ El nombre es obligatorio', true); return; }

    const updated = { ...State.profile, name, username, bio, goalBooks: goal, avatar: newAvatar };
    State.profile = updated;

    // Update navbar avatar
    const navImg = document.getElementById('navAvatarImg');
    if (navImg) navImg.src = newAvatar.replace('w=200&h=200', 'w=80&h=80');

    closeEditProfile();
    showToast('✅ Perfil actualizado correctamente');
    updateLibraryStats();
}

/* ============================================
   SETTINGS
   ============================================ */
function openSettings() {
    closeProfileModal();
    const settingToggle = document.getElementById('settingDarkMode');
    if (settingToggle) settingToggle.checked = State.theme === 'dark';
    document.getElementById('settingsModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeSettings() {
    document.getElementById('settingsModal').classList.remove('show');
    document.body.style.overflow = '';
}

function saveSettings() {
    closeSettings();
    showToast('⚙️ Configuración guardada');
}

/* ============================================
   SEARCH
   ============================================ */
function toggleSearch() {
    const overlay = document.getElementById('searchOverlay');
    overlay.classList.toggle('show');
    if (overlay.classList.contains('show')) setTimeout(() => document.getElementById('searchInput')?.focus(), 100);
}

function closeSearchOnBackdrop(e) { if (e.target === e.currentTarget) toggleSearch(); }

function handleSearch() {
    const query = document.getElementById('searchInput')?.value.toLowerCase().trim() || '';
    const results = document.getElementById('searchResults');
    if (!results) return;
    if (!query) { results.innerHTML = '<p style="text-align:center;color:var(--gray-400);padding:2rem;font-size:0.9rem;">Escribe para buscar...</p>'; return; }
    const filtered = API.books.filter(b => b.title.toLowerCase().includes(query) || b.author.toLowerCase().includes(query));
    if (!filtered.length) { results.innerHTML = '<p style="text-align:center;color:var(--gray-400);padding:2rem;">Sin resultados</p>'; return; }
    results.innerHTML = filtered.map(book => `
        <div class="search-result-item" onclick="toggleSearch();navigateTo('catalog');openBookModal(${book.id})">
            <div class="search-result-item__img"><img src="${book.img}" alt="${book.title}" width="40" height="56"></div>
            <div class="search-result-item__info"><h4>${book.title}</h4><p>${book.author} · ${book.genre}</p></div>
        </div>`).join('');
}

/* ============================================
   CATALOG FILTERS
   ============================================ */
function filterCatalog() { renderCatalog(getFilteredBooks()); }

function selectGenre(el, genre) {
    document.querySelectorAll('.genre-tag').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    const sel = document.getElementById('catalogGenre');
    if (sel) sel.value = genre;
    filterCatalog();
}

/* ============================================
   BOOK MODAL
   ============================================ */
function openBookModal(id) {
    const book = API.books.find(b => b.id === id);
    if (!book) return;
    const status = getBookStatus(id);
    const inLib = isInLibrary(id);
    const statusLabels = { read:'✅ Leído', reading:'📖 Leyendo', pending:'🔖 Pendiente', favorites:'❤️ Favorito' };
    document.getElementById('bookModalBody').innerHTML = `
        <div class="book-modal__cover"><img src="${book.img}" alt="${book.title}" width="280"></div>
        <div class="book-modal__details">
            <h2 id="bookModalTitle">${book.title}</h2>
            <p class="book-modal__author-name">${book.author}</p>
            <div class="book-modal__meta">
                <span class="badge badge--primary">${book.badge}</span>
                <span class="badge badge--success">★ ${book.rating}</span>
                <span class="badge badge--info">${book.pages} páginas</span>
                <span class="badge badge--warning">${book.year}</span>
                ${inLib ? `<span class="badge badge--success">${statusLabels[status]}</span>` : ''}
            </div>
            <p class="book-modal__synopsis">${book.synopsis}</p>
            <div class="book-modal__actions">
                <button class="btn btn--primary" onclick="addToLibrary(${id},'reading');closeBookModal();showToast('📖 Leyendo ${book.title.replace(/'/g,"\\'")} 📚')">📚 Empezar a leer</button>
                <button class="btn btn--secondary" onclick="addToLibrary(${id},'pending');closeBookModal();showToast('🔖 Añadido a pendientes')">🔖 Pendiente</button>
                <button class="btn btn--ghost" onclick="addToLibrary(${id},'favorites');closeBookModal();showToast('❤️ Añadido a favoritos')">❤️</button>
            </div>
        </div>`;
    document.getElementById('bookModal').classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeBookModal() { document.getElementById('bookModal').classList.remove('show'); document.body.style.overflow = ''; }

/* ============================================
   COMMUNITY TABS
   ============================================ */
function switchTab(tabId, btn) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.community-tab').forEach(t => t.classList.remove('active'));
    document.getElementById('tab-' + tabId)?.classList.add('active');
    if (btn) btn.classList.add('active');
}

function toggleFaq(btn) {
    const item = btn.parentElement;
    const wasOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
}

/* ============================================
   MOBILE MENU
   ============================================ */
function toggleMobile() {
    const toggle = document.getElementById('mobileToggle');
    const menu = document.getElementById('mobileMenu');
    toggle.classList.toggle('active');
    menu.classList.toggle('show');
    document.body.style.overflow = menu.classList.contains('show') ? 'hidden' : '';
}
function closeMobile() {
    document.getElementById('mobileToggle')?.classList.remove('active');
    document.getElementById('mobileMenu')?.classList.remove('show');
    document.body.style.overflow = '';
}

/* ============================================
   TOAST
   ============================================ */
function showToast(message, isError = false) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast--error' : ''}`;
    toast.innerHTML = `<span class="toast__icon">${isError ? '❌' : '✅'}</span><span class="toast__message">${message}</span><button class="toast__close" onclick="this.parentElement.remove()">×</button>`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

/* ============================================
   FORMS
   ============================================ */
function handleNewsletter(e) { e.preventDefault(); showToast('📬 ¡Suscripción exitosa!'); e.target.reset(); }
function handleContact(e) { e.preventDefault(); showToast('📨 Mensaje enviado. Te responderemos pronto.'); e.target.reset(); }

/* ============================================
   SCROLL
   ============================================ */
function handleScroll() {
    document.getElementById('navbar')?.classList.toggle('scrolled', window.scrollY > 50);
    document.getElementById('scrollTop')?.classList.toggle('show', window.scrollY > 400);
}
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
window.addEventListener('scroll', handleScroll, { passive: true });

/* ============================================
   KEYBOARD
   ============================================ */
document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); toggleSearch(); }
    if (e.key === 'Escape') {
        document.getElementById('searchOverlay').classList.remove('show');
        closeBookModal(); closeProfileModal(); closeEditProfile(); closeSettings();
    }
});

/* ============================================
   EXPOSE GLOBALS
   ============================================ */
Object.assign(window, {
    navigateTo, toggleSearch, closeSearchOnBackdrop, handleSearch,
    openProfile, closeProfileModal, openEditProfile, closeEditProfile, selectAvatar, saveProfile,
    openSettings, closeSettings, saveSettings, toggleTheme, toggleThemeFromSettings,
    filterCatalog, selectGenre, openBookModal, closeBookModal,
    quickAddLibrary, switchLibraryTab, confirmRemove,
    switchTab, toggleFaq, toggleMobile, showToast,
    handleNewsletter, handleContact, scrollToTop
});

/* ============================================
   INIT
   ============================================ */
document.addEventListener('DOMContentLoaded', () => {
    // Apply saved theme
    applyTheme(State.theme);

    // Render all sections
    renderTrendingBooks();
    renderCatalog(API.books);
    renderBlog();
    renderUsers();
    renderActivity();
    renderChallenges();
    renderClubs();
    updateLibraryStats();

    // Handle hash routing
    const hash = window.location.hash.replace('#', '');
    if (hash && ['home','catalog','library','blog','community','contact'].includes(hash)) navigateTo(hash);

    // Intersection observer animations
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.feature-card,.testimonial-card,.book-card-full,.blog-card,.user-card,.challenge-card,.community-stat-card,.contact-info-card,.library-stat').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });
});
