// Заявка на анализ МРТ: хранит данные из формы и выводит их в консоль
class AnalysisRequest {
    constructor(doctor, email, examDate, priority, sequences, comment) {
        this.doctor = doctor;
        this.email = email;
        this.examDate = examDate;
        this.priority = priority;
        this.sequences = sequences;
        this.comment = comment;
        this.createdAt = new Date();
    }

    // форматированный вывод: заголовок группы и по строке на каждое поле, значения выровнены
    print() {
        const examDate = this.examDate.split('-').reverse().join('.');
        const rows = [
            ['Врач', this.doctor],
            ['E-mail', this.email],
            ['Дата исследования', examDate],
            ['Срочность', this.priority],
            ['Последовательности', this.sequences.length > 0 ? this.sequences.join(', ') : 'не выбраны'],
            ['Комментарий', this.comment || 'нет'],
        ];

        console.group(`Заявка на анализ от ${this.createdAt.toLocaleString('ru-RU')}`);
        for (const [label, value] of rows) {
            console.log(`${(label + ':').padEnd(20)}${value}`);
        }
        console.groupEnd();
    }
}

// Для каждого проверяемого поля: обычная подсказка и функция проверки.
// check получает данные формы и возвращает текст ошибки, а если всё хорошо — пустую строку
const fields = {
    doctor: {
        tip: 'Фамилия и инициалы, например Иванов И.И.',
        check(data) {
            const doctor = data.get('doctor').trim();
            if (doctor === '') {
                return 'Укажите ФИО врача';
            }
            if (/[^а-яё .-]/i.test(doctor)) {
                return 'Только русские буквы, пробел, точка и дефис';
            }
            if (!doctor.includes(' ')) {
                return 'Нужны фамилия и инициалы через пробел';
            }
            return '';
        },
    },
    email: {
        tip: 'На этот адрес придёт отчёт',
        check(data) {
            const email = data.get('email').trim();
            if (email === '') {
                return 'Укажите e-mail для отчёта';
            }
            if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
                return 'Адрес должен быть вида doctor@clinic.ru';
            }
            return '';
        },
    },
    'exam-date': {
        tip: 'Когда было сделано МРТ',
        check(data) {
            const examDate = data.get('exam-date');
            if (examDate === '') {
                return 'Выберите дату исследования';
            }
            if (new Date(examDate) > new Date()) {
                return 'Дата исследования не может быть в будущем';
            }
            return '';
        },
    },
    sequences: {
        tip: 'Главная для модели — T1-CE, остальные уточняют результат',
        check(data) {
            if (data.getAll('sequences').length === 0) {
                return 'Отметьте хотя бы одну последовательность';
            }
            return '';
        },
    },
    comment: {
        tip: 'Необязательно, до 300 символов',
        check(data) {
            const length = data.get('comment').length;
            if (length > 300) {
                return `Слишком длинно: ${length} из 300 символов`;
            }
            return '';
        },
    },
    consent: {
        tip: '',
        check(data) {
            if (data.get('consent') === null) {
                return 'Без согласия заявку отправить нельзя';
            }
            return '';
        },
    },
};

const form = document.querySelector('#request-form');
const formStatus = document.querySelector('#form-status');

// Пишет под полем ошибку (красным) или обычную подсказку, если ошибки нет
function showHint(name, error) {
    const hint = document.querySelector(`#${name}-hint`);
    hint.textContent = error || fields[name].tip;
    hint.classList.toggle('form__hint_error', error !== '');

    // у текстовых полей ещё и рамка; у групп checkbox рамки нет, там только подсказка
    const input = form.querySelector(`.form__input[name="${name}"]`);
    if (input) {
        input.classList.toggle('form__input_invalid', error !== '');
    }
}

// Проверяет одно поле. Возвращает true, если ошибок нет
function checkField(name) {
    const error = fields[name].check(new FormData(form));
    showHint(name, error);
    return error === '';
}

function showStatus(text, isError) {
    formStatus.textContent = text;
    formStatus.classList.toggle('form__status_error', isError);
}

// При загрузке под всеми полями обычные подсказки
for (const name in fields) {
    showHint(name, '');
}

// Проверка во время ввода. Обработчик один на всю форму: событие input всплывает от поля к форме,
// а event.target — то поле, в котором сейчас печатают или щёлкают
form.addEventListener('input', (event) => {
    const name = event.target.name;
    if (name in fields) {
        checkField(name);
    }
});

form.addEventListener('submit', (event) => {
    event.preventDefault();

    // Перед отправкой проверяем все поля: часть из них пользователь мог вообще не трогать
    let errors = 0;
    for (const name in fields) {
        if (!checkField(name)) {
            errors++;
        }
    }
    if (errors > 0) {
        showStatus(`Заявка не отправлена: исправьте поля с ошибками (${errors})`, true);
        form.querySelector('.form__input_invalid')?.focus();
        return;
    }

    const data = new FormData(form);
    const request = new AnalysisRequest(
        data.get('doctor').trim(),
        data.get('email').trim(),
        data.get('exam-date'),
        data.get('priority'),
        data.getAll('sequences'),
        data.get('comment').trim(),
    );
    request.print();
    showStatus('Заявка сформирована, данные выведены в консоль (F12 → Console).', false);
});
