const sectionButtons = document.querySelectorAll('.page-shortcuts button[aria-controls]');

function showSection(id) {
    for (const button of sectionButtons) {
        const panel = document.getElementById(button.getAttribute('aria-controls'));
        const selected = panel.id === id;
        panel.hidden = !selected;
        button.setAttribute('aria-pressed', String(selected));
    }
}

for (const button of sectionButtons) {
    button.addEventListener('click', () => showSection(button.getAttribute('aria-controls')));
}

for (const button of document.querySelectorAll('[data-show-section]')) {
    button.addEventListener('click', () => showSection(button.dataset.showSection));
}
