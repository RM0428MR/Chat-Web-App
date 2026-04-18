# =============================================================================
# Chat アプリ用 Makefile
# -----------------------------------------------------------------------------
# React + Firebase で構築されたチャットアプリのタスクランナーです。
# 実装本体は chat-app/ ディレクトリ配下にあります。
#
# 使い方:
#   make            ヘルプ（コマンド一覧）を表示します
#   make <target>   各タスクを実行します
# =============================================================================

# ---- 設定 -------------------------------------------------------------------

# アプリ本体のディレクトリ
APP_DIR := chat-app

# パッケージマネージャ
PNPM := pnpm

# Firebase CLI: グローバルにあればそれを使い、無ければ npx でフォールバックする
FIREBASE := $(shell command -v firebase 2>/dev/null || echo "npx --yes firebase-tools")

# Google Cloud CLI / gsutil（Storage CORS 設定用）
GCLOUD := $(shell command -v gcloud 2>/dev/null)
GSUTIL := $(shell command -v gsutil 2>/dev/null)

# chat-app/.env から Storage バケット名を読み取る（未設定時は空）
# 引用符を取り除き、空白も trim してシェル注入を防ぐ
STORAGE_BUCKET := $(shell sed -n 's/^VITE_FIREBASE_STORAGE_BUCKET=//p' $(APP_DIR)/.env 2>/dev/null | head -n 1 | tr -d '"'\''' | tr -d '[:space:]')

# 依存インストール完了を示すセンチネルファイル
# このファイルが package.json / pnpm-lock.yaml より古いと自動で pnpm install が走る
NODE_MODULES_STAMP := $(APP_DIR)/node_modules/.install-stamp

# ---- メタ -------------------------------------------------------------------

# `make` 単体実行時は help を表示する
.DEFAULT_GOAL := help

# ファイルに対応しないターゲット一覧（make の挙動を安定させるため必須）
.PHONY: help install reinstall dev dev-emulator emulator test build preview deploy deploy-hosting \
        deploy-rules deploy-storage-cors show-storage-cors firebase-login firebase-logout clean ci _ensure-deps

# ---- ヘルプ -----------------------------------------------------------------

help: ## 利用可能なコマンド一覧を表示します
	@echo ""
	@echo "Chat アプリ Makefile - 利用可能なコマンド"
	@echo "============================================="
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""
	@echo "例: make dev    /    make build    /    make deploy"
	@echo ""

# ---- セットアップ -----------------------------------------------------------

install: ## 依存パッケージをインストールします（pnpm install）
	@echo "==> 依存パッケージをインストールします"
	cd $(APP_DIR) && $(PNPM) install
	@touch $(NODE_MODULES_STAMP)

reinstall: ## node_modules を削除してから再インストールします
	@echo "==> node_modules を削除して再インストールします"
	rm -rf $(APP_DIR)/node_modules
	cd $(APP_DIR) && $(PNPM) install
	@touch $(NODE_MODULES_STAMP)

# 依存セットアップの自動化（センチネルファイル）
# package.json / pnpm-lock.yaml が更新されると自動で pnpm install が走る
$(NODE_MODULES_STAMP): $(APP_DIR)/package.json $(APP_DIR)/pnpm-lock.yaml
	@echo "==> 依存パッケージが未インストール / 古いため自動で install を実行します"
	cd $(APP_DIR) && $(PNPM) install
	@touch $@

# 内部ヘルパー（保険）: vite バイナリが存在しなければ強制で install を実行する
_ensure-deps:
	@if [ ! -x "$(APP_DIR)/node_modules/.bin/vite" ]; then \
		echo "==> node_modules が不完全のため自動で install を実行します"; \
		cd $(APP_DIR) && $(PNPM) install; \
		touch $(NODE_MODULES_STAMP); \
	fi

# ---- 開発 -------------------------------------------------------------------

dev: _ensure-deps $(NODE_MODULES_STAMP) ## 開発サーバーを起動します（http://localhost:3000）
	@echo "==> 開発サーバーを起動します"
	cd $(APP_DIR) && $(PNPM) run dev

emulator: ## Firebase Emulators を起動します（Auth/Firestore/Storage）
	@echo "==> Firebase Emulators を起動します"
	$(FIREBASE) emulators:start --only auth,firestore,storage

dev-emulator: _ensure-deps $(NODE_MODULES_STAMP) ## Emulator + 開発サーバーを同時起動します
	@echo "==> Firebase Emulators + 開発サーバーを起動します"
	@echo "    Emulators UI: http://localhost:4000"
	@echo "    アプリ:       http://localhost:3000"
	@echo ""
	@echo "    ※ ターミナルを2つ使ってください:"
	@echo "    1) make emulator"
	@echo "    2) VITE_USE_EMULATORS=true make dev"

test: _ensure-deps $(NODE_MODULES_STAMP) ## テストを 1 回だけ実行します（CI モード・watch しない）
	@echo "==> テストを実行します"
	cd $(APP_DIR) && $(PNPM) run test:run

# ---- ビルド -----------------------------------------------------------------

build: _ensure-deps $(NODE_MODULES_STAMP) ## 本番ビルドを生成します（chat-app/build に出力）
	@echo "==> 本番ビルドを作成します"
	cd $(APP_DIR) && $(PNPM) run build

preview: build ## ビルド成果物を Firebase Hosting エミュレータで確認します
	@echo "==> Firebase Hosting エミュレータを起動します"
	$(FIREBASE) emulators:start --only hosting

# ---- デプロイ ---------------------------------------------------------------

deploy: build ## ビルドしてから Firebase 全体にデプロイします
	@echo "==> Firebase へデプロイします"
	$(FIREBASE) deploy

deploy-hosting: build ## ビルドしてから Hosting のみデプロイします
	@echo "==> Firebase Hosting のみデプロイします"
	$(FIREBASE) deploy --only hosting

deploy-rules: ## Firestore / Storage のルールをデプロイします
	@echo "==> Firestore / Storage のルールをデプロイします"
	$(FIREBASE) deploy --only firestore,storage

deploy-storage-cors: ## Storage バケットに CORS 設定を適用します（gcloud または gsutil が必要）
	@if [ -z "$(STORAGE_BUCKET)" ]; then \
		echo "VITE_FIREBASE_STORAGE_BUCKET が chat-app/.env に見つかりません"; \
		exit 1; \
	fi
	@BUCKET="$(STORAGE_BUCKET)"; \
	if [ -n "$(GCLOUD)" ]; then \
		echo "==> Storage CORS を gcloud で適用します: $$BUCKET"; \
		"$(GCLOUD)" storage buckets update "gs://$$BUCKET" --cors-file=storage.cors.json; \
	elif [ -n "$(GSUTIL)" ]; then \
		echo "==> Storage CORS を gsutil で適用します: $$BUCKET"; \
		"$(GSUTIL)" cors set storage.cors.json "gs://$$BUCKET"; \
	else \
		echo "gcloud または gsutil が必要です"; \
		exit 1; \
	fi

show-storage-cors: ## Storage バケットの CORS 設定を表示します（gcloud または gsutil が必要）
	@if [ -z "$(STORAGE_BUCKET)" ]; then \
		echo "VITE_FIREBASE_STORAGE_BUCKET が chat-app/.env に見つかりません"; \
		exit 1; \
	fi
	@BUCKET="$(STORAGE_BUCKET)"; \
	if [ -n "$(GCLOUD)" ]; then \
		"$(GCLOUD)" storage buckets describe "gs://$$BUCKET" --format="default(cors_config)"; \
	elif [ -n "$(GSUTIL)" ]; then \
		"$(GSUTIL)" cors get "gs://$$BUCKET"; \
	else \
		echo "gcloud または gsutil が必要です"; \
		exit 1; \
	fi

# ---- Firebase 認証 ----------------------------------------------------------

firebase-login: ## Firebase CLI にログインします
	@echo "==> Firebase にログインします"
	$(FIREBASE) login

firebase-logout: ## Firebase CLI からログアウトします
	@echo "==> Firebase からログアウトします"
	$(FIREBASE) logout

# ---- メンテナンス -----------------------------------------------------------

clean: ## ビルド成果物とデバッグログを削除します
	@echo "==> ビルド成果物を削除します"
	rm -rf $(APP_DIR)/build
	rm -f firebase-debug.log

ci: install test build ## CI 用の一括チェック（install → test → build）
	@echo "==> CI チェックが完了しました"
