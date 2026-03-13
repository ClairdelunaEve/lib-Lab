const { invoke } = window.__TAURI__.core;

let targetInputEl;
let resultMsg;
let modeInputEl;
let result = 'None';

function showNoImage(imgEl, placeholderEl) {
  imgEl.src = "";
  imgEl.style.display = "none";
  placeholderEl.style.display = "flex"; // .placeholderが中央揃えならflexがおすすめ
}
function changeInputPossible(isPossible){
  document.getElementById("title-input").disabled = !isPossible;
  document.getElementById("author-input").disabled = !isPossible;
  document.getElementById("isbn-input").disabled = !isPossible;
  document.getElementById("location-input").disabled = !isPossible;
}

function show_book(book){
  // 入力フォームに自動セット（手動編集も可能にする）
  document.getElementById("title-input").value = book.title;
  document.getElementById("author-input").value = book.author;
  document.getElementById("isbn-input").value = book.id;

  let coverImg = document.getElementById("book-cover");
  let noImage = document.getElementById("no-image");

  if (book.cover_img && book.cover_img !== "") {
    // 画像URLが存在する場合
    coverImg.src = book.cover_img;
    coverImg.style.display = "block"; // 画像を表示
    noImage.style.display = "none";   // placeholderを隠す
  } else {
    // 画像URLが空の場合
    showNoImage(coverImg, noImage);
  }

  // 3. 画像の読み込みエラー（404など）への対策
  coverImg.onerror = () => {
    showNoImage(coverImg, noImage);
  };
}

function resetShowBook() {
  document.getElementById("title-input").value = "";
  document.getElementById("author-input").value = "";
  document.getElementById("isbn-input").value = "";
  document.getElementById("location-input").value = "";

  const coverImg = document.getElementById('book-cover');
  const noImage = document.getElementById('no-image');
  coverImg.src = "";
  coverImg.style.display = 'none';
  noImage.style.display = 'flex';
}

async function search_book() {
  if (modeInputEl.checked){
    console.log("データベースアクセスでの検索")
    changeInputPossible(false)
  }
  else{
    if (targetInputEl.value != ""){
      try {
        changeInputPossible(true)
        // Rust側から Book オブジェクト（または null）が返ってくる
        const book = await invoke("api_search_book", {isbn: targetInputEl.value});
        if (book) {
          show_book(book)
          resultMsg.textContent = "";
        } else {
          resultMsg.textContent = "見つかりませんでした。手動で入力してください。";
          // ISBNだけは入れてあげる
          document.getElementById("isbn-input").value = targetInputEl.value;
        }
      } catch (error) {
        console.error("Rustエラー:", error);
        resultMsg.textContent = "通信または解析に失敗しました。";
      }
    }else
    {
      resetShowBook()
    }
  }
  targetInputEl.value = ""
}


window.addEventListener("DOMContentLoaded", () => {
  targetInputEl = document.getElementById("search-input");
  resultMsg = document.getElementById("search-result");
  modeInputEl = document.getElementById('radio-search');
  
  document.querySelectorAll('input[name="mode"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (modeInputEl.checked){
        document.getElementById('mode-content').style.display = 'none';
        document.getElementById('search-input').placeholder = 'キーワードを入力して検索...';
      }
      else{
        document.getElementById('mode-content').style.display = 'block';
        document.getElementById('search-input').placeholder = 'ISBNを入力して登録...';
      }
      resetShowBook()
  });

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    search_book();
  });
});
});
