// Single localStorage key for the entire Phase 3 application state object
const STORAGE_KEY = "lootSplitterState";

// Shared application state (lootInventory is the source of truth; partySize defaults to 1)
let lootInventory = [];
let partySize = 1;

// Cache existing DOM elements by ID (safe because script is loaded with defer)
const partySizeInput = document.getElementById("party-size");
const partyMessage = document.getElementById("party-message");
const nameInput = document.getElementById("loot-name");
const valueInput = document.getElementById("loot-value");
const quantityInput = document.getElementById("loot-quantity");
const addButton = document.getElementById("add-loot-btn");
const splitButton = document.getElementById("split-loot-btn");
const resetAllButton = document.getElementById("reset-all-btn");
const validationMessage = document.getElementById("validation-message");
const splitMessage = document.getElementById("split-message");
const noLootMessage = document.getElementById("noLootMessage");
const lootTableContainer = document.getElementById("lootTableContainer");
const lootRows = document.getElementById("lootRows");
const lootTotalContainer = document.getElementById("loot-total-container");
const totalLootDisplay = document.getElementById("totalLoot");
const splitTotalContainer = document.getElementById("split-total-container");
const splitTotalDisplay = document.getElementById("split-total-value");
const perMemberContainer = document.getElementById("per-member-container");
const perMemberDisplay = document.getElementById("per-member-value");

// Checks whether a value is a whole number of at least 1
function isValidPartySize(value) {
    return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= 1;
}

// Validates a single restored loot item before allowing it into application state
function isValidLootItem(item) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
        return false;
    }

    const hasValidName = typeof item.name === "string" && item.name.trim() !== "";
    const hasValidValue = typeof item.value === "number" && Number.isFinite(item.value) && item.value >= 0;
    const hasValidQuantity =
        typeof item.quantity === "number" &&
        Number.isFinite(item.quantity) &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1;

    return hasValidName && hasValidValue && hasValidQuantity;
}

// Serializes current state into a single JSON object and saves it to localStorage
function saveState() {
    const stateToSave = {
        lootArray: lootInventory,
        partySize: partySize
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
}

// Retrieves, parses, and validates saved state on page load without rendering
function restoreState() {
    const rawSaved = localStorage.getItem(STORAGE_KEY);

    if (rawSaved === null) {
        partySize = 1;
        partySizeInput.value = String(partySize);
        return;
    }

    let parsed;
    try {
        parsed = JSON.parse(rawSaved);
    } catch (error) {
        // Recover cleanly from malformed JSON using default state
        lootInventory = [];
        partySize = 1;
        partySizeInput.value = String(partySize);
        return;
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        lootInventory = [];
        partySize = 1;
        partySizeInput.value = String(partySize);
        return;
    }

    // Restore valid party size or fall back to default 1
    if (isValidPartySize(parsed.partySize)) {
        partySize = parsed.partySize;
    } else {
        partySize = 1;
    }
    partySizeInput.value = String(partySize);

    // Filter loot entries so only valid items enter the in-memory loot array
    const validLoot = [];
    if (Array.isArray(parsed.lootArray)) {
        for (let i = 0; i < parsed.lootArray.length; i++) {
            const candidate = parsed.lootArray[i];
            if (isValidLootItem(candidate)) {
                validLoot.push({
                    name: candidate.name.trim(),
                    value: candidate.value,
                    quantity: candidate.quantity
                });
            }
        }
    }

    lootInventory = validLoot;
}

// Clears in-memory state, restores default party size of 1, and removes localStorage entry
function resetAll() {
    lootInventory = [];
    partySize = 1;
    partySizeInput.value = "1";

    validationMessage.textContent = "";
    validationMessage.className = "status-message";
    partyMessage.textContent = "";
    partyMessage.className = "status-message";

    // Remove saved key directly; never call saveState() here
    localStorage.removeItem(STORAGE_KEY);

    updateUI();
}

// Updates partySize state when input changes; invalid input does not overwrite saved partySize
function handlePartySizeChange() {
    const rawPartySize = partySizeInput.value.trim();
    const parsedSize = Number(rawPartySize);

    if (rawPartySize === "" || !isValidPartySize(parsedSize)) {
        partySize = null;
        partyMessage.textContent = rawPartySize !== ""
            ? "Enter a whole number of 1 or more party members."
            : "";
        updateUI();
        return;
    }

    partySize = parsedSize;
    partyMessage.textContent = "";
    saveState();
    updateUI();
}

// Validates inputs before mutating loot state, persists state, then updates UI
function addLoot() {
    validationMessage.textContent = "";
    validationMessage.className = "status-message";

    const itemName = nameInput.value.trim();
    const rawValue = valueInput.value.trim();
    const rawQuantity = quantityInput.value.trim();

    const itemValue = Number(rawValue);
    const itemQuantity = Number(rawQuantity);

    if (itemName === "") {
        validationMessage.textContent = "Error: Loot name cannot be empty.";
        return;
    }

    // Zero is allowed for free/found items, but negative or non-finite values are rejected
    if (rawValue === "" || !Number.isFinite(itemValue) || itemValue < 0) {
        validationMessage.textContent = "Error: Loot value must be a valid number of 0.00 or more.";
        return;
    }

    if (
        rawQuantity === "" ||
        !Number.isFinite(itemQuantity) ||
        !Number.isInteger(itemQuantity) ||
        itemQuantity < 1
    ) {
        validationMessage.textContent = "Error: Quantity must be a whole number of 1 or more.";
        return;
    }

    // Store each item as a plain object literal with name, value, and quantity
    lootInventory.push({
        name: itemName,
        value: itemValue,
        quantity: itemQuantity
    });

    validationMessage.textContent =
        "Added " + itemQuantity + " × '" + itemName + "' ($" + itemValue.toFixed(2) + " each).";
    validationMessage.className = "status-message success";

    nameInput.value = "";
    valueInput.value = "";
    quantityInput.value = "1";
    nameInput.focus();

    saveState();
    updateUI();
}

// Removes the selected loot item using splice(), saves state, and refreshes the UI
function removeLoot(index) {
    if (index < 0 || index >= lootInventory.length) {
        return;
    }

    lootInventory.splice(index, 1);
    validationMessage.textContent = "";
    validationMessage.className = "status-message";

    saveState();
    updateUI();
}

// Centralizes all totals, list rendering, split math, button gating, and visibility
// Never reads from or writes to localStorage
function updateUI() {
    // 1. Calculate totals from state using a traditional indexed for loop
    let totalLoot = 0;
    for (let i = 0; i < lootInventory.length; i++) {
        totalLoot += lootInventory[i].value * lootInventory[i].quantity;
    }

    // 2. Render loot list dynamically using a loop
    lootRows.innerHTML = "";
    const hasLoot = lootInventory.length > 0;
    const hasValidPartySize = isValidPartySize(partySize);

    if (!hasLoot) {
        noLootMessage.classList.remove("hidden");
        lootTableContainer.classList.add("hidden");
    } else {
        noLootMessage.classList.add("hidden");
        lootTableContainer.classList.remove("hidden");

        for (let i = 0; i < lootInventory.length; i++) {
            const row = document.createElement("div");
            row.className = "loot-row";

            const nameCell = document.createElement("div");
            nameCell.className = "loot-cell";
            nameCell.textContent = lootInventory[i].name;

            const valueCell = document.createElement("div");
            valueCell.className = "loot-cell";
            valueCell.textContent = "$" + lootInventory[i].value.toFixed(2);

            const quantityCell = document.createElement("div");
            quantityCell.className = "loot-cell";
            quantityCell.textContent = String(lootInventory[i].quantity);

            const actionCell = document.createElement("div");
            actionCell.className = "loot-cell loot-actions";

            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.textContent = "Remove";
            removeBtn.addEventListener("click", function () {
                removeLoot(i);
            });

            actionCell.appendChild(removeBtn);

            row.appendChild(nameCell);
            row.appendChild(valueCell);
            row.appendChild(quantityCell);
            row.appendChild(actionCell);

            lootRows.appendChild(row);
        }
    }

    // 3. Calculate split & 4. Enable/disable Split button & 5. Show/hide results
    if (!hasLoot) {
        splitButton.disabled = true;
        lootTotalContainer.classList.add("hidden");
        splitTotalContainer.classList.add("hidden");
        perMemberContainer.classList.add("hidden");
        splitMessage.textContent = "Add loot items to enable splitting.";
        splitMessage.className = "status-message";
        return;
    }

    totalLootDisplay.textContent = totalLoot.toFixed(2);
    lootTotalContainer.classList.remove("hidden");
    splitTotalDisplay.textContent = totalLoot.toFixed(2);
    splitTotalContainer.classList.remove("hidden");

    if (!hasValidPartySize) {
        splitButton.disabled = true;
        perMemberContainer.classList.add("hidden");
        splitMessage.textContent = "Enter a valid party size (whole number of 1 or more) to split loot.";
        splitMessage.className = "status-message";
        return;
    }

    splitButton.disabled = false;
    const perMemberShare = totalLoot / partySize;
    perMemberDisplay.textContent = perMemberShare.toFixed(2);
    perMemberContainer.classList.remove("hidden");

    splitMessage.textContent =
        "Split $" + totalLoot.toFixed(2) + " among " + partySize + " party member(s).";
    splitMessage.className = "status-message success";
}

// Register event listeners
addButton.addEventListener("click", addLoot);
splitButton.addEventListener("click", updateUI);
resetAllButton.addEventListener("click", resetAll);
partySizeInput.addEventListener("input", handlePartySizeChange);
partySizeInput.addEventListener("change", handlePartySizeChange);

// Startup lifecycle: restore state before first UI render
restoreState();
updateUI();