// Nothing is loaded from YouTube until a video is played.
document.addEventListener('click', function (event) {
  var link = event.target.closest('a.player');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  var frame = document.createElement('iframe');
  frame.src = 'https://www.youtube-nocookie.com/embed/' + link.dataset.id + '?autoplay=1&playsinline=1';
  frame.title = link.dataset.title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.allowFullscreen = true;
  var box = document.createElement('div');
  box.className = link.className;
  box.appendChild(frame);
  link.replaceWith(box);
  box.scrollIntoView({ block: 'nearest' }); // a Short widens when it plays on a phone
});
