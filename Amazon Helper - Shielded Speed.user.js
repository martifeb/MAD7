// ==UserScript==
// @name         Amazon Helper - Shielded Speed v25.8
// @version      25.8.0
// @description  Sincronización de estados de muelles GTDR → ODM
// @author       martifeb
// @match        https://*.amazon.com/*
// @match        https://www.amazonlogistics.eu/*
// @match        https://trans-logistics-eu.amazon.com/*
// @updateURL    https://raw.githubusercontent.com/martifeb/MAD7/main/Amazon%20Helper%20-%20Shielded%20Speed.user.js
// @downloadURL  https://raw.githubusercontent.com/martifeb/MAD7/main/Amazon%20Helper%20-%20Shielded%20Speed.user.js
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    const COLORES = {
        AZUL: "#1976D2", ROJO: "#D32F2F", GRIS: "#607D8B", VERDE: "#388E3C", NARANJA: "#FF9800"
    };

    // --- LÓGICA GTDR (EMISOR TURBO) ---
    if (window.location.href.includes("shipment-docking") || window.location.href.includes("/gtdr/")) {

        // --- DETECTOR DE USO ---
        let userInteracting = false;
        const setUserInteracting = () => { userInteracting = true; };
        window.addEventListener('mousemove', setUserInteracting);
        window.addEventListener('keydown', setUserInteracting);

        const capturarYRefrescar = () => {
            const tarjetas = document.querySelectorAll('[data-testid^="card-"]');

            if (tarjetas.length > 0) {
                const snapshot = {};
                tarjetas.forEach(card => {
                    const muelleId = card.getAttribute('data-testid').match(/(OB|IB|DD)\d+/i);
                    const estado = card.querySelector('[data-testid="docking-status"]');
                    if (muelleId && estado) {
                        const id = muelleId[0].toUpperCase();
                        let txt = estado.innerText.toUpperCase().replace("ESTADO", "").trim();
                        if (!txt.includes("DISPONIBLE") && txt !== "") {
                            snapshot[id] = {
                                t: txt,
                                r: (txt.includes("REALIZANDO") || txt.includes("CARGA")),
                                c: (txt.includes("INDOOR") || txt.includes("COMPLETADO") || txt.includes("REALIZADA"))
                            };
                        }
                    }
                });

                if (Object.keys(snapshot).length > 0) {
                    GM_setValue("global_sync_v28", snapshot);
                    GM_setValue("last_sync_v28", Date.now());
                }
            }

            setTimeout(() => {
                if (!userInteracting) {
                    window.location.reload();
                } else {
                    userInteracting = false;
                    capturarYRefrescar();
                }
            }, 4000);
        };

        setTimeout(capturarYRefrescar, 1300);
    }

    // --- LÓGICA ODM (VISUALIZADOR CON ESCUDO) ---
    if (window.location.href.includes("outbound-dock-management") || window.location.href.includes("/ssp/dock/")) {

        setInterval(() => {
            const datos = GM_getValue("global_sync_v28", {});
            const lastSync = GM_getValue("last_sync_v28", 0);

            const esDataMuyVieja = (Date.now() - lastSync > 25000);

            document.querySelectorAll('tr').forEach(fila => {
                const muelleMatch = fila.innerText.match(/(OB|IB|DD)\d+/);
                if (!muelleMatch) return;

                const id = muelleMatch[0].toUpperCase();
                const info = datos[id];
                const elMuelle = Array.from(fila.querySelectorAll('span, b, div'))
                    .find(el => el.textContent.trim().toUpperCase() === id && !el.classList.contains('badge-v21'));

                if (elMuelle) {
                    let badge = fila.querySelector('.badge-v21');
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'badge-v21';
                        badge.style = "margin-left:8px; padding:2px 10px; border-radius:15px; color:white; font-size:10px; font-weight:bold; display:inline-block;";
                        elMuelle.after(badge);
                    }

                    if (!info) {
                        if (esDataMuyVieja) {
                            badge.innerText = "NO ACOPLADA";
                            badge.style.backgroundColor = COLORES.GRIS;
                        }
                        return;
                    }

                    const textoNuevo = `${info.t}${info.c ? " ✅" : ""}`;
                    if (badge.innerText !== textoNuevo) {
                        badge.innerText = textoNuevo;
                        let color = COLORES.AZUL;
                        if (info.c) color = COLORES.VERDE;
                        else if (info.r) color = COLORES.NARANJA;
                        else if (info.t.includes("LIBERA")) color = COLORES.ROJO;
                        badge.style.backgroundColor = color;
                    }
                }
            });
        }, 500);
    }
})();
