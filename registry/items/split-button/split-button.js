/**
 * Makes the chosen method the main button's action: its label and value follow the checked item.
 * Run the action from the main button's click, reading its value.
 * Without this script the menu still checks the item, but the main button keeps its label.
 */
for (const group of document.querySelectorAll('.split-button')) {
  const main = group.querySelector('.split-button-main')
  const menu = document.getElementById(group.querySelector('[commandfor]')?.getAttribute('commandfor') ?? '')
  menu?.addEventListener('select', (event) => {
    const { item, value } = event.detail
    const label = item.querySelector('span')?.firstChild?.textContent?.trim() ?? item.textContent.trim()
    main.textContent = label
    main.value = value
  })
}
