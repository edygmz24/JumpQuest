// ========================
// Living world
// ========================
// Scenery that reacts: grass and flowers bending around the player, weather,
// critters. Presentation only: nothing here changes physics or score.
//
//   Alive.attach(scene)                      once per scene, from hdlook.js
//   Alive.gust(x, y, radius, strength)       push of air (landings, pounds, dashes)

const Alive = (() => {
    function attach(scene) {}
    function gust(x, y, radius, strength) {}
    return { attach, gust };
})();
