// Carbon tracking constants
const CARBON_CONFIG = {
    publicTransport: 0.089,
    car: 0.192,
    plane: 0.285
};

function isValidTrip(trip) {
    const tripDate = new Date(trip.date + 'T00:00:00');
    return tripDate >= userStartDate && tripDate <= userEndDate;
}

function estimateDistance(route, providedDistance, states) {
    if (providedDistance && providedDistance > 0) {
        return parseFloat(providedDistance);
    }

    let stateCount = 0;
    if (states && Array.isArray(states)) {
        stateCount = states.length;
    }

    if (stateCount >= 3) {
        return 300;
    } else if (stateCount === 2) {
        return 100;
    }
    return 10;
}

function calculateCarbonStats(trips) {
    const validTrips = trips.filter(trip => isValidTrip(trip));

    if (validTrips.length === 0) {
        return {
            averageCarbonPerTrip: 0,
            totalCarbonSavings: 0,
            carEquivalent: 0,
            planeEquivalent: 0
        };
    }

    let totalCarbon = 0;
    validTrips.forEach(trip => {
        const distance = estimateDistance(trip.route, trip.distance, trip.states);
        const carbon = distance * CARBON_CONFIG.publicTransport;
        totalCarbon += carbon;
    });

    const averageCarbonPerTrip = validTrips.length > 0 ? totalCarbon / validTrips.length : 0;

    const carEmissions = validTrips.length * averageCarbonPerTrip * (CARBON_CONFIG.car / CARBON_CONFIG.publicTransport);
    const planeEmissions = validTrips.length * averageCarbonPerTrip * (CARBON_CONFIG.plane / CARBON_CONFIG.publicTransport);

    const carbonSavingsVsCar = carEmissions - totalCarbon;
    const carbonSavingsVsPlane = planeEmissions - totalCarbon;

    const carEquivalentKm = carbonSavingsVsCar / CARBON_CONFIG.car;
    const planeEquivalentKm = carbonSavingsVsPlane / CARBON_CONFIG.plane;

    return {
        averageCarbonPerTrip: averageCarbonPerTrip,
        totalCarbonSavings: totalCarbon,
        carEmissions: carEmissions,
        planeEmissions: planeEmissions,
        carbonSavingsVsCar: carbonSavingsVsCar,
        carbonSavingsVsPlane: carbonSavingsVsPlane,
        carEquivalentKm: carEquivalentKm,
        planeEquivalentKm: planeEquivalentKm
    };
}

function updateCarbonStats(trips) {
    const carbonStats = calculateCarbonStats(trips);
    const totalKm = trips.reduce((sum, trip) => sum + (trip.distance || 0), 0);

    document.getElementById('carbonPerTrip').textContent = carbonStats.averageCarbonPerTrip.toFixed(1) + ' kg';
    document.getElementById('totalCarbonSavings').textContent = carbonStats.totalCarbonSavings.toFixed(1) + ' kg';

    document.getElementById('carbonPublicTransportKmValue').textContent = totalKm.toFixed(0) + ' km';
    document.getElementById('carbonVsCarValue').textContent = carbonStats.carEquivalentKm.toFixed(0) + ' km';
    document.getElementById('carbonVsPlaneValue').textContent = carbonStats.planeEquivalentKm.toFixed(0) + ' km';

    const footprintMessage = document.getElementById('carbonFootprintMessage');
    if (carbonStats.totalCarbonSavings > 0) {
        const message = t('carbonEquivalent').replace('{value}', carbonStats.carbonSavingsVsCar.toFixed(1));
        footprintMessage.textContent = '✅ ' + message;
        footprintMessage.style.display = 'block';
    } else {
        footprintMessage.style.display = 'none';
    }
}

function calculateTicketComparison(trips, austriaCost, salzburgCost, cardCost) {
    const validTrips = trips.filter(isValidTrip);
    let outside = 0;
    let missingStates = 0;
    let baseline = 0;

    validTrips.forEach(trip => {
        const cost = Number(trip.cost);
        baseline += cost;
        const states = Array.isArray(trip.states) ? [...new Set(trip.states.filter(Boolean))] : [];
        if (states.length === 0) {
            missingStates++;
        } else {
            outside += cost * (states.length - (states.includes('Salzburg') ? 1 : 0)) / states.length;
        }
    });

    return {
        tripCount: validTrips.length,
        baseline,
        missingStates,
        outside,
        austria: austriaCost,
        salzburg: missingStates ? null : salzburgCost + outside,
        card: missingStates ? null : salzburgCost + cardCost + outside * 0.5
    };
}

function updateTicketComparison(trips) {
    const salzburgInput = document.getElementById('salzburgTicketCost');
    const cardInput = document.getElementById('vorteilscardCost');
    if (!salzburgInput || !cardInput) return;

    const readPrice = input => input.value !== '' && input.validity.valid && Number.isFinite(input.valueAsNumber)
        ? input.valueAsNumber : null;
    const salzburgCost = readPrice(salzburgInput);
    const cardCost = readPrice(cardInput);
    const result = calculateTicketComparison(trips, Number(userTicketCost), salzburgCost ?? 0, cardCost ?? 0);
    const money = amount => new Intl.NumberFormat(getLocale(), { style: 'currency', currency: 'EUR' }).format(amount);
    const showDifference = (id, cost, reference, savedKey, extraKey) => {
        const element = document.getElementById(id);
        element.replaceChildren();
        element.classList.remove('extra-cost');
        if (cost === null || result.tripCount === 0) return;
        const difference = Math.round(reference * 100) - Math.round(cost * 100);
        const label = document.createElement('span');
        const amount = document.createElement('span');
        label.textContent = t(difference < 0 ? extraKey : savedKey);
        amount.textContent = money(Math.abs(difference) / 100);
        element.classList.toggle('extra-cost', difference < 0);
        element.append(label, amount);
    };

    setText('comparisonBaselineCost', money(result.baseline));
    setText('comparisonAustriaCost', money(result.austria));
    setText('comparisonAustriaDetail', formatText('comparisonAustriaDetail', { fixed: money(result.austria) }));
    setText('comparisonSalzburgCost', salzburgCost !== null && result.salzburg !== null ? money(result.salzburg) : '–');
    setText('comparisonCardCost', salzburgCost !== null && cardCost !== null && result.card !== null ? money(result.card) : '–');
    setText('comparisonSalzburgDetail', salzburgCost !== null && result.salzburg !== null
        ? formatText('comparisonDetail', { fixed: money(salzburgCost), outside: money(result.outside) }) : '');
    setText('comparisonCardDetail', salzburgCost !== null && cardCost !== null && result.card !== null
        ? formatText('comparisonDetail', { fixed: money(salzburgCost + cardCost), outside: money(result.outside * 0.5) }) : '');
    const salzburgTotal = salzburgCost !== null ? result.salzburg : null;
    const cardTotal = salzburgCost !== null && cardCost !== null ? result.card : null;
    showDifference('comparisonAustriaSavings', result.austria, result.baseline, 'comparisonSaved', 'comparisonExtra');
    showDifference('comparisonSalzburgSavings', salzburgTotal, result.baseline, 'comparisonSaved', 'comparisonExtra');
    showDifference('comparisonCardSavings', cardTotal, result.baseline, 'comparisonSaved', 'comparisonExtra');
    showDifference('comparisonSalzburgAustriaSavings', salzburgTotal, result.austria, 'comparisonSavedAustria', 'comparisonExtraAustria');
    showDifference('comparisonCardAustriaSavings', cardTotal, result.austria, 'comparisonSavedAustria', 'comparisonExtraAustria');
    setText('comparisonMissing', result.missingStates
        ? formatText('comparisonMissing', { count: result.missingStates }) : '');

    if (salzburgCost === null || cardCost === null) {
        setText('comparisonWinner', t('comparisonInvalid'));
    } else if (result.tripCount === 0) {
        setText('comparisonWinner', t('comparisonNoTrips'));
    } else if (result.missingStates) {
        setText('comparisonWinner', '');
    } else {
        const options = [
            [t('comparisonAustria'), result.austria],
            [t('comparisonSalzburg'), result.salzburg],
            [t('comparisonCard'), result.card]
        ];
        const lowest = Math.min(...options.map(option => Math.round(option[1] * 100)));
        const cheapest = options.filter(option => Math.round(option[1] * 100) === lowest).map(option => option[0]);
        setText('comparisonWinner', formatText('comparisonCheapest', { options: cheapest.join(' / ') }));
    }
}

function updateStats(trips) {
    const validTrips = trips.filter(trip => isValidTrip(trip));
    const totalCost = validTrips.reduce((sum, trip) => sum + trip.cost, 0);
    const totalKm = validTrips.reduce((sum, trip) => sum + (trip.distance || 0), 0);
    const monthsInRange = getMonthsInRange(userStartDate, userEndDate);
    const averageTripsPerMonth = monthsInRange > 0 ? validTrips.length / monthsInRange : 0;
    const averageCost = validTrips.length > 0 ? totalCost / validTrips.length : 0;
    const averageKm = validTrips.length > 0 ? totalKm / validTrips.length : 0;
    const savings = totalCost - userTicketCost;
    const progressPercent = Math.min(100, (totalCost / userTicketCost) * 100);

    document.getElementById('tripCount').textContent = validTrips.length;
    document.getElementById('totalCost').textContent = '€' + totalCost.toFixed(2);
    document.getElementById('totalKm').textContent = totalKm.toFixed(0) + ' km';
    document.getElementById('averageTripsPerMonth').textContent = averageTripsPerMonth.toFixed(1);
    document.getElementById('averageCost').textContent = '€' + averageCost.toFixed(2);
    document.getElementById('averageKm').textContent = averageKm.toFixed(0) + ' km';
    document.getElementById('savings').textContent = '€' + Math.abs(savings).toFixed(2);
    document.getElementById('progressFill').style.width = progressPercent + '%';

    const savingsLabel = document.getElementById('savingsLabel');
    const savingsBox = document.querySelector('.stat-savings');
    if (savings >= 0) {
        savingsLabel.textContent = t('savingsLabelPositive');
        if (savingsBox) {
            savingsBox.classList.remove('negative');
        }
    } else {
        savingsLabel.textContent = t('savingsLabelNegative');
        if (savingsBox) {
            savingsBox.classList.add('negative');
        }
    }

    const messageEl = document.getElementById('message');
    const summaryEl = document.getElementById('savingsSummary');
    if (messageEl) {
        messageEl.classList.add('hidden');
    }
    if (validTrips.length === 0) {
        if (summaryEl) {
            summaryEl.textContent = '';
        }
    } else if (savings >= 0) {
        if (summaryEl) {
            const amount = Math.abs(savings).toFixed(2);
            summaryEl.textContent = t('savingsSummaryPositive').replace('{amount}', amount);
        }
    } else {
        if (summaryEl) {
            summaryEl.textContent = t('savingsSummaryNegative');
        }
    }

    generateHeatmap(trips);
    updateTicketComparison(trips);
    generateStatesHeatmap(validTrips);
    updateCarbonStats(trips);
}

function updateDaysRemaining() {
    const now = new Date();
    const daysLeft = Math.max(0, Math.ceil((userEndDate - now) / (1000 * 60 * 60 * 24)));
    document.getElementById('daysRemaining').textContent = formatText('daysRemaining', { days: daysLeft });

    const expiryOptions = { day: '2-digit', month: 'short', year: 'numeric' };
    document.getElementById('expiryDate').textContent = userEndDate.toLocaleDateString(getLocale(), expiryOptions);
}

function getMonthsInRange(startDate, endDate) {
    if (!(startDate instanceof Date) || !(endDate instanceof Date)) {
        return 0;
    }
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return 0;
    }
    if (endDate < startDate) {
        return 0;
    }
    const startYear = startDate.getFullYear();
    const startMonth = startDate.getMonth();
    const endYear = endDate.getFullYear();
    const endMonth = endDate.getMonth();
    return (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
}

function formatDate(dateStr) {
    const date = new Date(dateStr + 'T00:00:00');
    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    return date.toLocaleDateString(getLocale(), options);
}
