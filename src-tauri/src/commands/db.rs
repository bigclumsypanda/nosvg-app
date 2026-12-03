// Pooled `execute` calls may run on different connections; atomic batches must run here in one transaction.

use serde::Deserialize;
use sqlx::Acquire;
use tauri::{AppHandle, Manager, Runtime};
use tauri_plugin_sql::DbInstances;

use crate::security::error::CommandError;

pub const APP_DATABASE_FILE_NAME: &str = "nosvg.db";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbStep {
    pub sql: String,
    #[serde(default)]
    pub params: Vec<serde_json::Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DbTransactionRequest {
    pub steps: Vec<DbStep>,
}

pub(crate) fn app_database_key<R: Runtime>(app: &AppHandle<R>) -> Result<String, CommandError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::service(format!("cannot resolve app data dir: {error}")))?;
    Ok(app_database_key_from_dir(&dir))
}

fn app_database_key_from_dir(dir: &std::path::Path) -> String {
    format!(
        "sqlite:{}",
        dir.join(APP_DATABASE_FILE_NAME).to_string_lossy()
    )
}

pub(crate) fn app_database_path<R: Runtime>(app: &AppHandle<R>) -> Result<String, CommandError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| CommandError::service(format!("cannot resolve app data dir: {error}")))?;
    Ok(dir
        .join(APP_DATABASE_FILE_NAME)
        .to_string_lossy()
        .into_owned())
}

fn sql_error(operation: &str, error: sqlx::Error) -> CommandError {
    CommandError::service(format!("db.transaction {operation} failed: {error}"))
}

#[tauri::command(rename = "db.transaction")]
pub async fn db_transaction<R: Runtime>(
    app: AppHandle<R>,
    request: DbTransactionRequest,
) -> Result<(), CommandError> {
    let db_key = app_database_key(&app)?;

    let instances = app.state::<DbInstances>();
    let pools = instances.0.read().await;
    let pool = match pools.get(&db_key) {
        Some(tauri_plugin_sql::DbPool::Sqlite(pool)) => pool.clone(),
        None => {
            return Err(CommandError::service(
                "application database is not loaded; run app.database_info + plugin load first",
            ))
        }
    };
    drop(pools);

    let mut connection = pool
        .acquire()
        .await
        .map_err(|error| sql_error("acquire", error))?;

    sqlx::query("PRAGMA foreign_keys = ON")
        .execute(&mut *connection)
        .await
        .map_err(|error| sql_error("pragma foreign_keys", error))?;

    let mut transaction = connection
        .begin()
        .await
        .map_err(|error| sql_error("begin", error))?;

    for step in &request.steps {
        let mut query = sqlx::query(&step.sql);
        for value in &step.params {
            if value.is_null() {
                query = query.bind(None::<serde_json::Value>);
            } else if let Some(text) = value.as_str() {
                query = query.bind(text.to_string());
            } else if let Some(number) = value.as_number() {
                // Bind fitting integers as i64/u64: the SQL plugin binds every JSON number as f64, storing flag/counter columns as REAL.
                if let Some(int) = number.as_i64() {
                    query = query.bind(int);
                } else if let Some(uint) = number.as_u64() {
                    match i64::try_from(uint) {
                        Ok(int) => query = query.bind(int),
                        Err(_) => query = query.bind(uint as f64),
                    }
                } else {
                    query = query.bind(number.as_f64().unwrap_or_default());
                }
            } else {
                query = query.bind(value);
            }
        }
        query
            .execute(&mut *transaction)
            .await
            .map_err(|error| sql_error("execute", error))?;
    }

    transaction
        .commit()
        .await
        .map_err(|error| sql_error("commit", error))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn database_key_uses_app_data_dir_and_fixed_file_name() {
        let key = app_database_key_from_dir(std::path::Path::new("/app/data"));
        let (scheme, path) = key.split_once(':').expect("key must be a sqlite: URL");
        assert_eq!(scheme, "sqlite");
        assert_eq!(
            std::path::Path::new(path),
            std::path::Path::new("/app/data").join(APP_DATABASE_FILE_NAME)
        );
    }

    #[test]
    fn database_key_always_ends_with_the_canonical_file_name() {
        for dir in ["/a/b", "/", "/app data/ユーザー"] {
            let key = app_database_key_from_dir(std::path::Path::new(dir));
            assert!(key.starts_with("sqlite:"));
            assert!(key.ends_with(APP_DATABASE_FILE_NAME));
        }
        assert_eq!(APP_DATABASE_FILE_NAME, "nosvg.db");
    }
}
