// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
pub mod models;
use crate::models::Book;

use tauri_plugin_sql::{Migration, MigrationKind};

use dotenvy::dotenv;
use std::env;

#[tauri::command]
async fn api_search_book(isbn: String) -> Result<Option<Book>, String> {
    // .envファイルを読み込む
    dotenv().ok();
    
    // 環境変数からキーを取得
    let api_key = env::var("BOOKS_API_KEY")
        .map_err(|_| "API_KEY not found in .env")?;

    // Google Books APIのエンドポイント
    let url = format!("https://www.googleapis.com/books/v1/volumes?q=isbn:{}&key={}", isbn, api_key);
    
    let response = reqwest::get(&url)
        .await
        .map_err(|e| e.to_string())?
        .json::<serde_json::Value>()
        .await
        .map_err(|e| e.to_string())?;

    if let Some(items) = response.get("items").and_then(|i| i.as_array()) {
        if let Some(book_data) = items.get(0) {
            let info = book_data.get("volumeInfo");
            
            let title = info.and_then(|v| v.get("title"))
                .and_then(|v| v.as_str()).unwrap_or("").to_string();
            
            let authors = info.and_then(|v| v.get("authors"))
                .and_then(|v| v.as_array())
                .map(|a| a.iter().filter_map(|v| v.as_str()).collect::<Vec<_>>().join(", "))
                .unwrap_or_default();

            // 書影URLを取得
            let cover = info.and_then(|v| v.get("imageLinks"))
                .and_then(|v| v.get("thumbnail"))
                .and_then(|v| v.as_str()).unwrap_or("").to_string();

            // Googleの画像URLはデフォルトで http なので https に置換しておくと安全です
            let secure_cover = cover.replace("http://", "https://");

            return Ok(Some(Book {
                isbn,
                title,
                author: authors,
                cover_img: secure_cover,
                location: "".to_string(),
            }));
        }
    }

    Ok(None)
}

// データベース初期化
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // マイグレーション（初期化・構造変更）の定義
    let migrations = vec![
        Migration {
            version: 1,
            description: "create_books_table",
            sql: "CREATE TABLE IF NOT EXISTS books (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                isbn TEXT,
                title TEXT NOT NULL,
                author TEXT,
                cover_img TEXT,
                location TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );",
            kind: MigrationKind::Up,
        }
    ];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:library.db", migrations)
                .build()
        )
        .invoke_handler(tauri::generate_handler![api_search_book])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
