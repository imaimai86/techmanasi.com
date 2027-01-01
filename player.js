// Nothing is loaded from YouTube until a visitor presses play.
(function () {
  var stage = document.getElementById('stage');
  var now = document.getElementById('now');
  var player = document.getElementById('player');
  var back = document.getElementById('back');
  var source = null; // the card to return to

  function frame(id, title) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&playsinline=1';
    f.title = title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    return f;
  }
  function find(id) { return document.querySelector('a.thumb[data-id="' + CSS.escape(id) + '"]'); }
  function scrollTo(el, block) {
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: block });
  }

  // Top player: a still picture until played.
  function show(id, play) {
    var thumb = find(id);
    if (!thumb) return false;
    var title = thumb.dataset.title;
    if (play) {
      stage.replaceChildren(frame(id, title));
    } else {
      var poster = document.createElement('a');
      poster.className = 'poster';
      poster.href = 'https://youtube.com/watch?v=' + id;
      poster.setAttribute('aria-label', 'Play: ' + title);
      poster.append(thumb.querySelector('img').cloneNode(), thumb.querySelector('.badge').cloneNode(true));
      stage.replaceChildren(poster);
    }
    now.textContent = title;
    document.querySelectorAll('a.thumb').forEach(function (a) { a.classList.toggle('current', a === thumb); });
    return true;
  }
  function current() { return document.querySelector('a.thumb.current') || document.querySelector('a.thumb'); }
  function stopMain() { if (stage.querySelector('iframe')) show(current().dataset.id, false); }

  // Shorts play inside their own card, one at a time.
  function stopShorts() {
    document.querySelectorAll('.shorts li.playing').forEach(function (card) {
      card.querySelector('iframe').remove();
      card.classList.remove('playing');
    });
  }
  function playShort(card) {
    stopShorts();
    stopMain();
    card.querySelector('.frame').prepend(frame(card.dataset.id, card.querySelector('h3').textContent));
    card.classList.add('playing');
    scrollTo(card, 'nearest');
  }

  // Full videos get a #watch-<id> link, so the browser's Back button returns to the card.
  function setBack(from) {
    source = from;
    back.hidden = !from;
    if (from) back.textContent = from.closest('.shorts') ? '← Back to the Short' : '← Back to the video list';
  }
  function open(id, from) {
    var hash = '#watch-' + id;
    if (location.hash.indexOf('#watch-') === 0) {
      history.replaceState(history.state, '', hash);
    } else {
      history.scrollRestoration = 'manual';
      history.pushState({ watch: true }, '', hash);
    }
    stopShorts();
    setBack(from);
    show(id, true);
    scrollTo(player, 'start');
  }
  function returnToSource() {
    var from = source;
    stopMain();
    setBack(null);
    if (!from) return;
    scrollTo(from, 'center');
    var target = from.matches('a') ? from : from.querySelector('a.btn');
    target.focus({ preventScroll: true });
  }
  function fromAddress() {
    var match = /^#watch-([\w-]+)$/.exec(location.hash);
    // Arriving by link or Back/Forward only selects the video; pressing play loads it.
    if (match) { if (show(match[1], false)) scrollTo(player, 'start'); }
    else returnToSource();
  }

  document.addEventListener('click', function (event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    var el = event.target.closest('a, button');
    if (!el) return;
    if (el.matches('a.thumb')) { event.preventDefault(); open(el.dataset.id, el); }
    else if (el.matches('a.full')) { event.preventDefault(); open(el.dataset.id, el.closest('li')); }
    else if (el.matches('a.short')) { event.preventDefault(); playShort(el.closest('li')); }
    else if (el.matches('a.poster')) { event.preventDefault(); stopShorts(); show(current().dataset.id, true); }
    else if (el === back) {
      if (history.state && history.state.watch) history.back();
      else { history.replaceState(null, '', location.pathname); returnToSource(); }
    }
  });
  window.addEventListener('popstate', fromAddress);
  current().classList.add('current');
  if (location.hash) fromAddress();
})();
