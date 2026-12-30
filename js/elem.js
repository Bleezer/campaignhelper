// Rövidítések HTML-elemek készítéséhez. A szöveg mindig textContent-be kerül,
// így egy leírás vagy gombostű sosem futhat le kódként.
export const $ = id => document.getElementById(id);
export const uj = (nev, szoveg = '', tul = {}) => Object.assign(document.createElement(nev), { textContent: szoveg }, tul);
