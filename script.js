$(function () {
    // 1. 거래 배열과 카테고리 준비
    const categories = { '지출': ['식비', '교통', '쇼핑', '문화', '기타'], '수입': ['용돈', '급여', '기타'] };
    const storageKey = 'moneylog-transactions-v1';
    let transactions = [];
    let chart = null;
    let storageError = false;
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
        if (Array.isArray(saved)) transactions = saved;
    } catch (error) { storageError = true; }

    function today() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    function won(value) { return value.toLocaleString('ko-KR') + '원'; }
    function status(message, type) {
        $('#status').removeClass('error success').addClass(type).text(message);
    }
    // 2. 브라우저 저장 (서버 없이 새로고침 후에도 유지)
    function save() {
        try { localStorage.setItem(storageKey, JSON.stringify(transactions)); return true; }
        catch (error) { return false; }
    }
    function notifySaved(message) {
        if (save()) status(message, 'success');
        else status('화면에는 반영했지만 브라우저 저장에 실패했습니다.', 'error');
    }
    function setCategories() {
        const list = categories[$('#type').val()];
        $('#category').empty();
        list.forEach(function (name) { $('#category').append($('<option>').text(name)); });
    }
    // 3. 수입, 지출, 잔액 계산
    function updateTotals() {
        let income = 0, expense = 0;
        transactions.forEach(function (item) {
            if (item.type === '수입') income += item.amount;
            else expense += item.amount;
        });
        $('#income').text(won(income));
        $('#expense').text(won(expense));
        $('#balance').text(won(income - expense));
    }
    // 4. 검색 및 필터링, jQuery DOM 조작
    function renderList() {
        const keyword = $('#search').val().trim().toLowerCase();
        const type = $('#filter').val();
        const month = $('#month').val();
        const filtered = transactions.filter(function (item) {
            return (type === 'all' || item.type === type) &&
                (!month || item.date.startsWith(month)) &&
                (item.memo + ' ' + item.category).toLowerCase().includes(keyword);
        }).sort(function (a, b) { return b.date.localeCompare(a.date); });
        const list = $('#transaction-list').empty();
        $('#count').text(filtered.length + '건 / 전체 ' + transactions.length + '건');
        if (filtered.length === 0) {
            list.append($('<tr>').append($('<td>').attr('colspan', 6).addClass('empty').text('표시할 거래 내역이 없습니다.')));
        }
        filtered.forEach(function (item) {
            const row = $('<tr>');
            [item.date, item.type, item.category, item.memo].forEach(function (value) { row.append($('<td>').text(value)); });
            row.append($('<td>').addClass(item.type === '수입' ? 'income' : 'expense').text((item.type === '수입' ? '+' : '-') + won(item.amount)));
            row.append($('<td>').append($('<button>').attr({'type':'button', 'data-id':item.id}).addClass('delete').text('삭제')));
            list.append(row);
        });
    }
    // 5. 선택 항목: Chart.js 도넛 그래프
    function updateChart() {
        const totals = {};
        transactions.forEach(function (item) {
            if (item.type === '지출') totals[item.category] = (totals[item.category] || 0) + item.amount;
        });
        const labels = Object.keys(totals);
        if (chart) { chart.destroy(); chart = null; }
        $('#chart-summary').text(labels.map(function (name) { return name + ' ' + won(totals[name]); }).join(' · '));
        if (typeof Chart === 'undefined') {
            $('#expense-chart').hide(); $('#chart-empty').show().text('그래프 라이브러리를 불러오지 못했습니다.'); return;
        }
        $('#chart-empty').text('지출을 등록하면 그래프가 표시됩니다.').toggle(labels.length === 0);
        $('#expense-chart').toggle(labels.length > 0);
        if (!labels.length) return;
        chart = new Chart(document.getElementById('expense-chart'), {
            type: 'doughnut',
            data: { labels: labels, datasets: [{ data: Object.values(totals), backgroundColor: ['#23775c', '#78ad91', '#e7b96b', '#7694c3', '#b194c3'], borderWidth: 2 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }
    function render() { updateTotals(); renderList(); updateChart(); }
    // 6. 거래 등록 및 선택 항목: 입력 오류/완료 상태 안내
    $('#date').val(today()); setCategories();
    $('#type').on('change', setCategories);
    $('#transaction-form').on('submit', function (event) {
        event.preventDefault();
        const date = $('#date').val();
        const type = $('#type').val();
        const category = $('#category').val();
        const amount = Number($('#amount').val());
        const memo = $('#memo').val().trim();
        if (!date || !memo || !Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000000) {
            status('날짜와 내용을 입력하고 금액은 1~10억 원 사이의 정수로 입력하세요.', 'error'); return;
        }
        transactions.push({ id: Date.now() + '-' + Math.random().toString(36).slice(2), date, type, category, amount, memo });
        notifySaved('거래가 등록되었습니다.');
        $('#amount, #memo').val(''); render();
    });
    // 7. 삭제 및 검색 이벤트
    $('#transaction-list').on('click', '.delete', function () {
        if (!confirm('이 거래를 삭제하시겠습니까?')) return;
        const id = $(this).attr('data-id');
        transactions = transactions.filter(function (item) { return item.id !== id; });
        notifySaved('거래가 삭제되었습니다.'); render();
    });
    $('#search').on('input', renderList);
    $('#filter, #month').on('change', renderList);
    $('#clear-filter').on('click', function () { $('#search, #month').val(''); $('#filter').val('all'); renderList(); });
    // 8. 시연용 예시 데이터 (외부 API는 사용하지 않음)
    $('#sample').on('click', function () {
        if (!confirm('가상 거래 4건을 추가하시겠습니까?')) return;
        const examples = [['수입','용돈',300000,'이번 달 용돈'],['지출','식비',12000,'점심 식사'],['지출','교통',1500,'버스'],['지출','문화',18000,'영화 관람']];
        examples.forEach(function (v, i) { transactions.push({id: Date.now() + '-sample-' + i + '-' + Math.random().toString(36).slice(2), date: today(), type:v[0], category:v[1], amount:v[2], memo:v[3]}); });
        notifySaved('예시 거래 4건을 추가했습니다.'); render();
    });
    render();
    if (storageError) status('저장된 거래를 읽지 못했습니다.', 'error');
});
