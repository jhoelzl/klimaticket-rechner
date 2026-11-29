// Initialize Supabase
function initSupabase() {
    try {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    } catch (err) {
        console.error('Supabase initialization failed:', err);
        showToast('⚠️ Cloud-Verbindung konnte nicht hergestellt werden', 'error');
    }
}

function initTodayDate() {
    const dateInput = document.getElementById('tripDate');
    if (dateInput) {
        dateInput.value = today;
    }
}

async function reloadData() {
    const reloadBtn = document.getElementById('reloadBtn');
    reloadBtn.style.opacity = '0.5';
    reloadBtn.style.transform = 'rotate(180deg)';
    reloadBtn.style.transition = 'transform 0.6s ease';

    try {
        await loadData();
        showToast(t('dataRefreshed'), 'success');
    } catch (err) {
        console.error('Reload error:', err);
        showToast(t('refreshFailed'), 'error');
    } finally {
        setTimeout(() => {
            reloadBtn.style.opacity = '1';
            reloadBtn.style.transform = 'rotate(0deg)';
        }, 600);
    }
}

function initPullToRefresh() {
    document.addEventListener('touchstart', (e) => {
        if (window.scrollY === 0) {
            touchStartY = e.touches[0].clientY;
        }
    }, false);

    document.addEventListener('touchmove', (e) => {
        if (isRefreshing || window.scrollY !== 0) return;

        const touchY = e.touches[0].clientY;
        const diff = touchY - touchStartY;

        if (diff > 100 && !isRefreshing) {
            isRefreshing = true;
            reloadData();
            setTimeout(() => {
                isRefreshing = false;
            }, 2000);
        }
    }, false);
}

function initEscapeHandling() {
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (document.getElementById('authModal').classList.contains('active')) {
                closeAuthModal();
            } else if (document.getElementById('settingsModal').classList.contains('active')) {
                closeSettingsModal();
            } else if (document.getElementById('editTripModal').classList.contains('active')) {
                closeEditTripModal();
            } else if (document.getElementById('quickAddModal').classList.contains('active')) {
                closeQuickAddModal();
            }
        }
    });
}

function initThemeListener() {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        const savedTheme = localStorage.getItem('theme');
        if (!savedTheme) {
            document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
            updateDarkModeToggle(e.matches);
        }
    });
}

function initServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker
            .register('sw.js', { updateViaCache: 'none' })
            .then((registration) => registration.update())
            .catch(err => console.log('Service Worker registration failed:', err));
    }
}

function initEventListeners() {
    const bindClick = (id, handler) => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('click', handler);
        }
    };

    const bindSubmit = (id, handler) => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('submit', handler);
        }
    };

    bindClick('reloadBtn', reloadData);
    bindClick('settingsBtn', openSettingsModal);
    bindClick('profileBtn', handleAuthToggle);
    bindClick('authBtn', handleAuth);

    bindClick('heatmapPrevBtn', previousHeatmapMonth);
    bindClick('heatmapNextBtn', nextHeatmapMonth);

    bindClick('yearPrevBtn', () => changeYear(-1));
    bindClick('yearNextBtn', () => changeYear(1));

    bindClick('filterNoStateBtn', toggleNoStateFilter);
    bindClick('filterOutOfRangeBtn', toggleOutOfRangeFilter);
    bindClick('filterNoDistanceBtn', toggleNoDistanceFilter);
    ['tripSearch', 'tripStateFilter', 'tripDateFrom', 'tripDateTo', 'tripSort'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', () => displayTrips(allTripsForHeatmap));
    });
    bindClick('tripFiltersReset', () => {
        ['tripSearch', 'tripStateFilter', 'tripDateFrom', 'tripDateTo'].forEach(id => {
            document.getElementById(id).value = '';
        });
        document.getElementById('tripSort').value = 'newest';
        showOnlyNoState = false;
        showOnlyOutOfRange = false;
        showOnlyNoDistance = false;
        ['filterNoStateBtn', 'filterOutOfRangeBtn', 'filterNoDistanceBtn'].forEach(id => {
            const button = document.getElementById(id);
            button.style.background = '';
            button.style.color = '';
        });
        updateNoStateFilterCount(allTripsForHeatmap);
        updateOutOfRangeFilterCount(allTripsForHeatmap);
        updateNoDistanceFilterCount(allTripsForHeatmap);
        displayTrips(allTripsForHeatmap);
    });

    document.querySelectorAll('[data-quick="main"]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const cost = parseFloat(btn.dataset.cost);
            const distance = btn.dataset.distance ? parseFloat(btn.dataset.distance) : null;
            addQuickTrip(cost, btn.dataset.route, distance);
        });
    });

    bindClick('saveTripBtn', addTrip);

    bindClick('exportJsonBtn', exportJSON);
    bindClick('exportCsvBtn', exportCSV);
    bindClick('exportPdfBtn', exportPDF);
    bindClick('importBtn', importData);
    bindClick('deleteBtn', clearAllData);

    const importFile = document.getElementById('importFile');
    if (importFile) {
        importFile.addEventListener('change', handleFileImport);
    }

    bindClick('authModalCloseBtn', closeAuthModal);
    bindClick('loginTab', () => switchAuthTab('login'));
    bindClick('signupTab', () => switchAuthTab('signup'));
    bindClick('loginCancelBtn', closeAuthModal);
    bindClick('signupCancelBtn', closeAuthModal);
    bindSubmit('loginForm', submitLogin);
    bindSubmit('signupForm', submitSignup);

    bindClick('settingsModalCloseBtn', closeSettingsModal);
    bindClick('darkModeToggle', toggleDarkMode);
    bindClick('settingsCancelBtn', closeSettingsModal);
    bindSubmit('settingsForm', submitSettings);

    ['salzburgTicketCost', 'vorteilscardCost'].forEach(id => {
        const input = document.getElementById(id);
        if (!input) return;
        const saved = localStorage.getItem(id);
        if (saved !== null) input.value = saved;
        input.addEventListener('input', () => {
            if (input.value !== '' && input.validity.valid && Number.isFinite(input.valueAsNumber)) {
                localStorage.setItem(id, input.value);
            }
            updateTicketComparison(allTripsForHeatmap);
        });
    });

    bindClick('editTripModalCloseBtn', closeEditTripModal);
    bindClick('editTripCancelBtn', closeEditTripModal);
    bindSubmit('editTripForm', submitEditTrip);

    bindClick('quickAddModalCloseBtn', closeQuickAddModal);
    bindClick('quickAddCancelBtn', closeQuickAddModal);
    bindSubmit('quickAddForm', submitCustomQuickAddTrip);

    document.querySelectorAll('[data-quick="modal"]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const cost = parseFloat(btn.dataset.cost);
            const distance = btn.dataset.distance ? parseFloat(btn.dataset.distance) : null;
            submitQuickAddTrip(cost, btn.dataset.route, distance);
        });
    });

    const heatmapContent = document.getElementById('heatmapContent');
    if (heatmapContent) {
        heatmapContent.addEventListener('click', (event) => {
            const dayCell = event.target.closest('.heatmap-day');
            if (dayCell && dayCell.dataset.date) {
                openQuickAddFromCalendar(dayCell.dataset.date);
            }
        });
        heatmapContent.addEventListener('mouseover', (event) => {
            const dayCell = event.target.closest('.heatmap-day');
            if (dayCell && dayCell.dataset.date) {
                showTripTooltip(event, dayCell.dataset.date);
            }
        });
        heatmapContent.addEventListener('mouseout', (event) => {
            const dayCell = event.target.closest('.heatmap-day');
            if (dayCell && dayCell.dataset.date) {
                hideTripTooltip();
            }
        });
    }

    const yearOverview = document.getElementById('yearOverview');
    if (yearOverview) {
        yearOverview.addEventListener('click', (event) => {
            const monthCard = event.target.closest('.month-card');
            if (monthCard) {
                jumpToMonth(Number(monthCard.dataset.year), Number(monthCard.dataset.month));
            }
        });
    }

    const tripsList = document.getElementById('tripsList');
    if (tripsList) {
        tripsList.addEventListener('click', (event) => {
            const editButton = event.target.closest('.trip-edit');
            if (editButton) {
                editTrip(Number(editButton.dataset.id));
                return;
            }
            const deleteButton = event.target.closest('.trip-delete');
            if (deleteButton) {
                deleteTrip(Number(deleteButton.dataset.id));
            }
        });
    }
}

async function checkAuth() {
    try {
        await handleEmailConfirmation();

        const { data: { user } } = await supabase.auth.getUser();
        currentUser = user;
        updateAuthUI();
        loadData();
    } catch (err) {
        console.error('Auth check failed:', err);
        updateAuthUI();
        loadData();
    }
}

async function handleEmailConfirmation() {
    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get('token_hash');
    const type = params.get('type');

    if (tokenHash && type === 'email_signup') {
        try {
            showToast(t('emailConfirming'), 'success');
            const { error } = await supabase.auth.verifyOtp({
                token_hash: tokenHash,
                type: 'email'
            });

            if (error) throw error;

            window.history.replaceState({}, document.title, window.location.pathname);
            showToast(t('emailConfirmed'), 'success');
        } catch (err) {
            console.error('Email confirmation error:', err);
            window.history.replaceState({}, document.title, window.location.pathname);
            showToast(formatText('emailConfirmFailed', { error: err.message }), 'error');
        }
    }
}

async function submitLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
        showToast(t('signingIn'), 'success');
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password
        });
        if (error) throw error;
        showToast(t('signedIn'), 'success');
        closeAuthModal();
        const { data: { user } } = await supabase.auth.getUser();
        currentUser = user;
        updateAuthUI();
        loadData();
    } catch (err) {
        console.error('Login error:', err);
        showToast(`❌ ${err.message || t('loginFailed')}`, 'error');
    }
}

async function submitSignup(e) {
    e.preventDefault();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const passwordConfirm = document.getElementById('signupPasswordConfirm').value;

    if (password !== passwordConfirm) {
        showToast(t('passwordsMismatch'), 'error');
        return;
    }

    if (password.length < 6) {
        showToast(t('passwordTooShort'), 'error');
        return;
    }

    try {
        showToast(t('creatingAccount'), 'success');
        const { error } = await supabase.auth.signUp({
            email,
            password
        });
        if (error) throw error;
        showToast(t('accountCreated'), 'success');
        closeAuthModal();
        const { data: { user } } = await supabase.auth.getUser();
        currentUser = user;
        updateAuthUI();
        loadData();
    } catch (err) {
        console.error('Signup error:', err);
        showToast(`❌ ${err.message || t('signUpFailed')}`, 'error');
    }
}

function handleAuth() {
    openAuthModal();
}

async function handleAuthToggle() {
    if (currentUser) {
        await logout();
    } else {
        openAuthModal();
    }
}

async function logout() {
    try {
        await supabase.auth.signOut();
        currentUser = null;
        userTicketCost = DEFAULT_TICKET_COST;
        updateAuthUI();
        showToast(t('signedOut'), 'success');
    } catch (err) {
        console.error('Logout error:', err);
    }
}

async function submitSettings(e) {
    e.preventDefault();
    const ticketCost = document.getElementById('ticketCostInput').value;
    const startDate = document.getElementById('startDateInput').value;
    const endDate = document.getElementById('endDateInput').value;
    const language = document.getElementById('languageSelect').value;

    if (!ticketCost || isNaN(ticketCost) || parseFloat(ticketCost) < 0) {
        showToast(t('invalidAmount'), 'error');
        return;
    }

    if (!startDate || !endDate) {
        showToast(t('enterDates'), 'error');
        return;
    }

    if (new Date(startDate) >= new Date(endDate)) {
        showToast(t('startBeforeEnd'), 'error');
        return;
    }

    await saveUserSettings(ticketCost, startDate, endDate, language);
    applyLanguage(language);
    closeSettingsModal();
    showToast(t('settingsSaved'), 'success');
}

function updateAuthUI() {
    const profileBtn = document.getElementById('profileBtn');
    const authBtn = document.getElementById('authBtn');
    const settingsBtn = document.getElementById('settingsBtn');

    if (currentUser) {
        profileBtn.classList.remove('hidden');
        authBtn.classList.add('hidden');
        settingsBtn.classList.remove('hidden');
    } else {
        profileBtn.classList.add('hidden');
        authBtn.classList.remove('hidden');
        settingsBtn.classList.add('hidden');
    }
}

function updateNoStateFilterCount(trips) {
    const btn = document.getElementById('filterNoStateBtn');
    if (!btn) return;

    const count = trips.filter(trip => !trip.states || trip.states.length === 0).length;
    btn.style.display = (count > 0 || showOnlyNoState) ? '' : 'none';
    btn.dataset.count = String(count);
    if (showOnlyNoState) {
        btn.textContent = `${t('filterNoStateActive')} (${count})`;
    } else {
        btn.textContent = `${t('filterNoState')} (${count})`;
    }
}

function updateOutOfRangeFilterCount(trips) {
    const btn = document.getElementById('filterOutOfRangeBtn');
    if (!btn) return;

    const count = trips.filter(trip => !isValidTrip(trip)).length;
    btn.style.display = (count > 0 || showOnlyOutOfRange) ? '' : 'none';
    btn.dataset.count = String(count);
    if (showOnlyOutOfRange) {
        btn.textContent = `${t('filterOutOfRangeActive')} (${count})`;
    } else {
        btn.textContent = `${t('filterOutOfRange')} (${count})`;
    }
}

function updateNoDistanceFilterCount(trips) {
    const btn = document.getElementById('filterNoDistanceBtn');
    if (!btn) return;

    const count = trips.filter(trip => !trip.distance || trip.distance <= 0).length;
    btn.style.display = (count > 0 || showOnlyNoDistance) ? '' : 'none';
    btn.dataset.count = String(count);
    if (showOnlyNoDistance) {
        btn.textContent = `${t('filterNoDistanceActive')} (${count})`;
    } else {
        btn.textContent = `${t('filterNoDistance')} (${count})`;
    }
}

function toggleNoStateFilter() {
    showOnlyNoState = !showOnlyNoState;
    const btn = document.getElementById('filterNoStateBtn');
    if (showOnlyNoState) {
        btn.style.background = '#4caf50';
        btn.style.color = 'white';
        btn.textContent = `${t('filterNoStateActive')} (${btn.dataset.count || 0})`;
    } else {
        btn.style.background = '';
        btn.style.color = '';
        btn.textContent = `${t('filterNoState')} (${btn.dataset.count || 0})`;
    }
    loadData();
}

function toggleOutOfRangeFilter() {
    showOnlyOutOfRange = !showOnlyOutOfRange;
    const btn = document.getElementById('filterOutOfRangeBtn');
    if (showOnlyOutOfRange) {
        btn.style.background = '#4caf50';
        btn.style.color = 'white';
        btn.textContent = `${t('filterOutOfRangeActive')} (${btn.dataset.count || 0})`;
    } else {
        btn.style.background = '';
        btn.style.color = '';
        btn.textContent = `${t('filterOutOfRange')} (${btn.dataset.count || 0})`;
    }
    loadData();
}

function toggleNoDistanceFilter() {
    showOnlyNoDistance = !showOnlyNoDistance;
    const btn = document.getElementById('filterNoDistanceBtn');
    if (showOnlyNoDistance) {
        btn.style.background = '#4caf50';
        btn.style.color = 'white';
        btn.textContent = `${t('filterNoDistanceActive')} (${btn.dataset.count || 0})`;
    } else {
        btn.style.background = '';
        btn.style.color = '';
        btn.textContent = `${t('filterNoDistance')} (${btn.dataset.count || 0})`;
    }
    loadData();
}

async function addTrip() {
    const date = document.getElementById('tripDate').value;
    const route = document.getElementById('tripRoute').value.trim();
    const cost = parseFloat(document.getElementById('tripCost').value);
    const distance = document.getElementById('tripDistance').value.trim() ? parseFloat(document.getElementById('tripDistance').value) : null;
    const notes = document.getElementById('tripNotes').value.trim();

    const statesSelect = document.getElementById('tripStates');
    const states = Array.from(statesSelect.selectedOptions).map(opt => opt.value);

    if (!date || !route || !cost || cost <= 0) {
        showToast(t('fillRequiredFields'), 'error');
        return;
    }

    const trip = {
        date,
        route,
        cost: parseFloat(cost.toFixed(2)),
        distance: distance,
        notes,
        states: states.length > 0 ? states : ['Salzburg']
    };

    const storageTrip = prepareTripForStorage(trip);

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .insert([storageTrip]);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            trips.push({ ...storageTrip, id: Date.now(), timestamp: new Date().toISOString() });
            localStorage.setItem('trips', JSON.stringify(trips));
        }

        showToast(formatText('tripAdded', { route, cost: cost.toFixed(2) }));

        document.getElementById('tripRoute').value = '';
        document.getElementById('tripCost').value = '';
        document.getElementById('tripDistance').value = '';
        document.getElementById('tripNotes').value = '';
        document.getElementById('tripDate').value = today;

        loadData();

        setTimeout(() => {
            document.getElementById('tripsList').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
    } catch (err) {
        console.error('Add trip error:', err);
        showToast(formatText('saveFailed', { error: err.message }), 'error');
    }
}

async function addQuickTrip(cost, route, distance) {
    const trip = {
        date: today,
        route,
        cost,
        distance: distance || null,
        states: ['Salzburg']
    };

    const storageTrip = prepareTripForStorage(trip);

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .insert([storageTrip]);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            trips.push({ ...storageTrip, id: Date.now(), notes: '', timestamp: new Date().toISOString() });
            localStorage.setItem('trips', JSON.stringify(trips));
        }

        showToast(formatText('quickTripAdded', { route, cost: cost.toFixed(2) }));
        loadData();

        setTimeout(() => {
            document.getElementById('tripsList').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 300);
    } catch (err) {
        console.error('Quick trip error:', err);
        showToast(formatText('quickTripError', { error: err.message }), 'error');
    }
}

function openQuickAddFromCalendar(dateStr) {
    document.getElementById('quickAddDate').textContent = formatDate(dateStr);
    document.getElementById('quickTripRoute').value = '';
    document.getElementById('quickTripCost').value = '';
    document.getElementById('quickTripDistance').value = '';
    document.getElementById('quickTripNotes').value = '';
    document.getElementById('quickAddModal').classList.add('active');
    document.getElementById('quickAddModal').dataset.selectedDate = dateStr;
}

async function submitQuickAddTrip(cost, route, distance) {
    const dateStr = document.getElementById('quickAddModal').dataset.selectedDate;
    const notes = document.getElementById('quickTripNotes').value.trim();

    const trip = {
        date: dateStr,
        route,
        cost,
        distance: distance || null,
        notes,
        states: ['Salzburg']
    };

    const storageTrip = prepareTripForStorage(trip);

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .insert([storageTrip]);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            trips.push({ ...storageTrip, id: Date.now(), timestamp: new Date().toISOString() });
            localStorage.setItem('trips', JSON.stringify(trips));
        }

        showToast(formatText('quickTripAddedOn', { route, cost: cost.toFixed(2), date: formatDate(dateStr) }));
        closeQuickAddModal();
        loadData();
    } catch (err) {
        console.error('Quick add error:', err);
        showToast(formatText('quickTripError', { error: err.message }), 'error');
    }
}

async function submitCustomQuickAddTrip(event) {
    event.preventDefault();
    const dateStr = document.getElementById('quickAddModal').dataset.selectedDate;
    const route = document.getElementById('quickTripRoute').value.trim() || t('tripTitle');
    const cost = parseFloat(document.getElementById('quickTripCost').value);
    const distance = document.getElementById('quickTripDistance').value.trim()
        ? parseFloat(document.getElementById('quickTripDistance').value)
        : null;
    const notes = document.getElementById('quickTripNotes').value.trim();

    const statesSelect = document.getElementById('quickTripStates');
    const states = Array.from(statesSelect.selectedOptions).map(opt => opt.value);

    if (!cost || cost <= 0) {
        showToast(t('costRequired'), 'error');
        return;
    }

    const trip = {
        date: dateStr,
        route,
        cost,
        distance,
        notes,
        states: states.length > 0 ? states : ['Salzburg']
    };

    const storageTrip = prepareTripForStorage(trip);

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .insert([storageTrip]);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            trips.push({ ...storageTrip, id: Date.now(), timestamp: new Date().toISOString() });
            localStorage.setItem('trips', JSON.stringify(trips));
        }

        showToast(formatText('quickTripAddedOn', { route, cost: cost.toFixed(2), date: formatDate(dateStr) }));
        closeQuickAddModal();
        loadData();
    } catch (err) {
        console.error('Custom quick add error:', err);
        showToast(formatText('quickTripError', { error: err.message }), 'error');
    }
}

async function deleteTrip(id) {
    if (!confirm(t('deleteTripConfirm'))) return;

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .delete()
                .eq('id', id);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            const filtered = trips.filter(t => t.id !== id);
            localStorage.setItem('trips', JSON.stringify(filtered));
        }

        loadData();
    } catch (err) {
        console.error('Delete error:', err);
        showToast(formatText('deleteFailed', { error: err.message }), 'error');
    }
}

async function editTrip(id) {
    let trip = null;

    if (currentUser) {
        const { data, error } = await supabase
            .from('trips')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            showToast(t('tripLoadFailed'), 'error');
            return;
        }
        trip = normalizeTrip(data);
    } else {
        const trips = getLocalTrips();
        trip = trips.find(t => t.id === id);
        if (!trip) {
            showToast(t('tripNotFound'), 'error');
            return;
        }
    }

    currentEditTrip = trip;
    document.getElementById('editTripDate').value = trip.date;
    document.getElementById('editTripRoute').value = trip.route;
    document.getElementById('editTripCost').value = trip.cost;
    document.getElementById('editTripDistance').value = trip.distance || '';
    document.getElementById('editTripNotes').value = trip.notes || '';

    document.querySelectorAll('#editTripStates input').forEach(input => {
        input.checked = Array.isArray(trip.states) && trip.states.includes(input.value);
    });

    document.getElementById('editTripModal').classList.add('active');
}

async function submitEditTrip(e) {
    e.preventDefault();

    if (!currentEditTrip) return;

    const date = document.getElementById('editTripDate').value;
    const route = document.getElementById('editTripRoute').value.trim();
    const cost = parseFloat(document.getElementById('editTripCost').value);
    const distance = document.getElementById('editTripDistance').value.trim() ? parseFloat(document.getElementById('editTripDistance').value) : null;
    const notes = document.getElementById('editTripNotes').value.trim();

    const states = Array.from(document.querySelectorAll('#editTripStates input:checked')).map(input => input.value);

    if (!date || !route || !cost || cost <= 0) {
        showToast(t('fillRequiredFields'), 'error');
        return;
    }

    const updatedTrip = {
        date,
        route,
        cost: parseFloat(cost.toFixed(2)),
        distance: distance,
        notes,
        states
    };

    const storageTrip = { ...prepareTripForStorage(updatedTrip), bundeslaender: states };

    try {
        if (currentUser) {
            const { error } = await supabase
                .from('trips')
                .update(storageTrip)
                .eq('id', currentEditTrip.id);

            if (error) throw error;
        } else {
            const trips = getLocalTrips();
            const index = trips.findIndex(t => t.id === currentEditTrip.id);
            if (index === -1) throw new Error(t('tripNotFound'));
            trips[index] = { ...trips[index], ...updatedTrip, ...storageTrip };
            localStorage.setItem('trips', JSON.stringify(trips));
        }

        showToast(formatText('tripUpdated', { route }));
        closeEditTripModal();
        loadData();
    } catch (err) {
        console.error('Edit trip error:', err);
        showToast(formatText('saveFailed', { error: err.message }), 'error');
    }
}

function displayTrips(trips) {
    const tripsList = document.getElementById('tripsList');
    const search = document.getElementById('tripSearch').value.trim().toLocaleLowerCase();
    const state = document.getElementById('tripStateFilter').value;
    const from = document.getElementById('tripDateFrom').value;
    const to = document.getElementById('tripDateTo').value;
    const sort = document.getElementById('tripSort').value;
    const hasStates = trip => Array.isArray(trip.states) && trip.states.length > 0;
    const hasDistance = trip => Number(trip.distance) > 0;
    const filtered = trips.filter(trip => {
        const matchesSearch = `${trip.route} ${trip.notes || ''}`.toLocaleLowerCase().includes(search);
        return matchesSearch && (!state || (hasStates(trip) && trip.states.includes(state)))
            && (!from || trip.date >= from) && (!to || trip.date <= to)
            && (!showOnlyNoState || !hasStates(trip))
            && (!showOnlyOutOfRange || !isValidTrip(trip))
            && (!showOnlyNoDistance || !hasDistance(trip));
    });
    filtered.sort((a, b) => {
        if (sort === 'oldest') return a.date.localeCompare(b.date);
        if (sort === 'costHigh') return Number(b.cost) - Number(a.cost);
        if (sort === 'costLow') return Number(a.cost) - Number(b.cost);
        return b.date.localeCompare(a.date);
    });

    const cost = filtered.reduce((sum, trip) => sum + Number(trip.cost), 0);
    const distance = filtered.reduce((sum, trip) => sum + (hasDistance(trip) ? Number(trip.distance) : 0), 0);
    const missingDistance = filtered.filter(trip => !hasDistance(trip)).length;
    const summary = formatText('tripFilterSummary', {
        shown: filtered.length, total: trips.length,
        cost: new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'EUR' }).format(cost),
        distance: new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(distance)
    });
    setText('tripFilterSummary', summary + (missingDistance ? ` · ${formatText('tripMissingDistanceCount', { count: missingDistance })}` : ''));

    tripsList.replaceChildren();
    if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = t(trips.length ? 'tripNoMatches' : 'noTrips');
        tripsList.append(empty);
        return;
    }

    const addText = (parent, tag, className, value) => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = value;
        parent.append(element);
        return element;
    };
    filtered.forEach(trip => {
        const item = document.createElement('div');
        item.className = `trip-item${isValidTrip(trip) ? '' : ' out-of-range'}`;
        const info = addText(item, 'div', 'trip-info', '');
        addText(info, 'div', 'trip-date', formatDate(trip.date) + (isValidTrip(trip) ? '' : ` · ${t('outOfRangeBadge')}`));
        addText(info, 'strong', '', trip.route);
        if (trip.notes) addText(info, 'div', 'trip-details', trip.notes);
        addText(info, 'div', hasStates(trip) ? 'trip-details' : 'trip-details trip-warning',
            hasStates(trip) ? `📍 ${trip.states.join(', ')}` : t('tripMissingState'));
        addText(info, 'div', hasDistance(trip) ? 'trip-details' : 'trip-details trip-warning',
            hasDistance(trip) ? `📏 ${trip.distance} km` : t('tripMissingDistance'));
        const actions = addText(item, 'div', 'trip-item-actions', '');
        addText(actions, 'div', 'trip-cost', new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'EUR' }).format(Number(trip.cost)));
        const buttons = addText(actions, 'div', 'trip-buttons', '');
        const edit = addText(buttons, 'button', 'trip-edit', t('tripEditAction'));
        edit.type = 'button';
        edit.dataset.id = trip.id;
        edit.setAttribute('aria-label', formatText('tripEditAria', { route: trip.route }));
        const remove = addText(buttons, 'button', 'trip-delete', t('tripDeleteAction'));
        remove.type = 'button';
        remove.dataset.id = trip.id;
        remove.setAttribute('aria-label', formatText('tripDeleteAria', { route: trip.route }));
        tripsList.append(item);
    });
}

function initApp() {
    initSupabase();
    initDarkMode();
    initThemeListener();
    initTodayDate();
    initPullToRefresh();
    initEscapeHandling();
    initServiceWorker();
    initEventListeners();
    applyLanguage(currentLanguage);
    checkAuth();
}

window.initApp = initApp;
