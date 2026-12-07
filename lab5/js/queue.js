// Очередь анализов: таблица загружается с мок-сервера GET-запросом и обновляется раз в 5 минут
const SERVER_URL = 'http://localhost:8000';
const REFRESH_MS = 5 * 60 * 1000;

const STATUS_NAMES = {
    queued: 'В очереди',
    processing: 'Анализ',
    done: 'Готово',
};

const queueBody = document.querySelector('#queue-body');
const queueStatus = document.querySelector('#queue-status');
const refreshButton = document.querySelector('#queue-refresh');

// Время последней удачной загрузки: пока его нет, в таблице нечего показывать
let loadedAt = null;
// Номер таймера от setInterval, нужен, чтобы его остановить
let timerId = null;

function formatTime(date) {
    return date.toLocaleTimeString('ru-RU');
}

// '2026-12-07' → '07.12.2026'
function formatDate(isoDate) {
    return isoDate.split('-').reverse().join('.');
}

function createCell(text, modifier) {
    const cell = document.createElement('td');
    cell.className = 'data-table__cell';
    if (modifier) {
        cell.classList.add(`data-table__cell_${modifier}`);
    }
    cell.textContent = text;
    return cell;
}

function createBadge(item) {
    const badge = document.createElement('span');
    badge.className = `badge badge_${item.status}`;
    badge.textContent = STATUS_NAMES[item.status] ?? item.status;
    if (item.status === 'processing') {
        badge.textContent += ` ${item.progress}%`;
    }
    return badge;
}

// Одна строка на всю ширину таблицы вместо данных
function showMessageRow(text) {
    queueBody.innerHTML = '';
    const row = document.createElement('tr');
    row.className = 'data-table__row';
    const cell = createCell(text, 'message');
    cell.colSpan = 6;
    row.append(cell);
    queueBody.append(row);
}

function renderQueue(items) {
    if (items.length === 0) {
        showMessageRow('Очередь пуста');
        return;
    }

    queueBody.innerHTML = '';
    for (const item of items) {
        const row = document.createElement('tr');
        row.className = 'data-table__row';

        const statusCell = createCell('');
        statusCell.append(createBadge(item));

        // очаги известны только у готовых исследований; найденные подсвечиваем
        const lesionsCell = createCell(item.status === 'done' ? item.lesions : '—', 'num');
        if (item.lesions > 0) {
            lesionsCell.classList.add('highlight');
        }

        row.append(
            createCell(item.id, 'num'),
            createCell(item.doctor),
            createCell(formatDate(item.examDate)),
            createCell(item.sequences.join(', ')),
            statusCell,
            lesionsCell,
        );
        queueBody.append(row);
    }
}

function showStatus(text, isError) {
    queueStatus.textContent = text;
    queueStatus.classList.toggle('queue__status_error', isError);
}

async function loadQueue() {
    // таймер уже запущен, так что следующая загрузка будет через REFRESH_MS от этого момента
    const nextAt = new Date(Date.now() + REFRESH_MS);
    showStatus('Загружаем данные…', false);
    refreshButton.disabled = true;
    try {
        const response = await fetch(`${SERVER_URL}/queue`);
        // fetch не считает ошибкой ответы 404 или 500, поэтому статус проверяем сами
        if (!response.ok) {
            throw new Error(`сервер ответил ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data.items)) {
            throw new Error('в ответе нет списка исследований');
        }

        renderQueue(data.items);
        loadedAt = new Date();
        showStatus(`Данные получены в ${formatTime(loadedAt)}, следующее обновление в ${formatTime(nextAt)}`, false);
    } catch (error) {
        // TypeError бросает сам fetch, когда сервер не запущен или нет сети
        const reason = error instanceof TypeError ? 'сервер не отвечает' : error.message;
        console.error('Не удалось загрузить очередь:', error);

        if (loadedAt === null) {
            showMessageRow('Нет данных');
            showStatus(`Не удалось загрузить очередь: ${reason}. Следующая попытка в ${formatTime(nextAt)}`, true);
        } else {
            // старые строки не стираем, только предупреждаем, что они могли устареть
            showStatus(`Не удалось обновить: ${reason}. В таблице данные на ${formatTime(loadedAt)}, следующая попытка в ${formatTime(nextAt)}`, true);
        }
    } finally {
        refreshButton.disabled = false;
    }
}

// Загрузить прямо сейчас и заново запустить таймер:
// после ручного обновления следующее автоматическое будет через 5 минут, а не раньше
function refreshNow() {
    clearInterval(timerId);
    timerId = setInterval(loadQueue, REFRESH_MS);
    loadQueue();
}

refreshButton.addEventListener('click', refreshNow);
refreshNow();
