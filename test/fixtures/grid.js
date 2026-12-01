// Fake Pinterest grid: 10 cards (plus a duplicate and an imageless link), 10 more per scroll, 40 max.
// window.SIGNIN_AFTER = n shows a sign-in dialog after the nth append.
(function () {
  const main = document.querySelector('main');
  let made = 0, appends = 0, lastY = -1;
  const card = (id) => {
    const a = document.createElement('a');
    a.href = `/pin/${id}/`;
    a.setAttribute('aria-label', `Pin ${id}`);
    a.innerHTML = `<img src="/i.pinimg.com/236x/aa/${id}.jpg" srcset="/i.pinimg.com/236x/aa/${id}.jpg 1x, /i.pinimg.com/474x/aa/${id}.jpg 2x" alt="Alt ${id}">`;
    main.appendChild(a);
  };
  const addTen = () => {
    for (let i = 0; i < 10 && made < 40; i++) card(900000000 + ++made);
  };
  addTen();
  card(900000003); // duplicate
  const bare = document.createElement('a'); bare.href = '/pin/999999999/'; bare.textContent = 'no image'; main.appendChild(bare);
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - lastY) < 100) return;
    lastY = scrollY;
    if (made < 40) { addTen(); appends++; }
    if (window.SIGNIN_AFTER && appends >= window.SIGNIN_AFTER) document.getElementById('signin').hidden = false;
  });
})();
