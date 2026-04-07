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

# パッケージマネージャ（必要なら yarn/pnpm に差し替え可）
NPM := npm

# Firebase CLI: グローバルにあればそれを使い、無ければ npx でフォールバックする
FIREBASE := $(shell command -v firebase 2>/dev/null || echo "npx --yes firebase-tools")

# 依存インストール完了を示すセンチネルファイル
# このファイルが package.json / package-lock.json より古いと自動で npm install が走る
NODE_MODULES_STAMP := $(APP_DIR)/node_modules/.install-stamp

# ---- メタ -------------------------------------------------------------------

# `make` 単体実行時は help を表示する
.DEFAULT_GOAL := help

# ファイルに対応しないターゲット一覧（make の挙動を安定させるため必須）
.PHONY: help install reinstall dev test build preview deploy deploy-hosting \
        deploy-rules firebase-login firebase-logout clean ci _ensure-deps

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

install: ## 依存パッケージをインストールします（npm install）
	@echo "==> 依存パッケージをインストールします"
	cd $(APP_DIR) && $(NPM) install
	@touch $(NODE_MODULES_STAMP)

reinstall: ## node_modules を削除してから再インストールします
	@echo "==> node_modules を削除して再インストールします"
	rm -rf $(APP_DIR)/node_modules
	cd $(APP_DIR) && $(NPM) install
	@touch $(NODE_MODULES_STAMP)

# 依存セットアップの自動化（センチネルファイル）
# package.json / package-lock.json が更新されると自動で npm install が走る
$(NODE_MODULES_STAMP): $(APP_DIR)/package.json $(APP_DIR)/package-lock.json
	@echo "==> 依存パッケージが未インストール / 古いため自動で install を実行します"
	cd $(APP_DIR) && $(NPM) install
	@touch $@

# 内部ヘルパー（保険）: react-scripts バイナリが存在しなければ強制で install を実行する
# stamp ファイルだけでは検知できない「node_modules ディレクトリは存在するが中身が壊れている」
# というケースを救うための二段目の安全網。
_ensure-deps:
	@if [ ! -x "$(APP_DIR)/node_modules/.bin/react-scripts" ]; then \
		echo "==> node_modules が不完全のため自動で install を実行します"; \
		cd $(APP_DIR) && $(NPM) install; \
		touch $(NODE_MODULES_STAMP); \
	fi

# ---- 開発 -------------------------------------------------------------------

dev: _ensure-deps $(NODE_MODULES_STAMP) ## 開発サーバーを起動します（http://localhost:3000）
	@echo "==> 開発サーバーを起動します"
	cd $(APP_DIR) && $(NPM) run dev

test: _ensure-deps $(NODE_MODULES_STAMP) ## テストを 1 回だけ実行します（CI モード・watch しない）
	@echo "==> テストを実行します"
	cd $(APP_DIR) && CI=true $(NPM) test

# ---- ビルド -----------------------------------------------------------------

build: _ensure-deps $(NODE_MODULES_STAMP) ## 本番ビルドを生成します（chat-app/build に出力）
	@echo "==> 本番ビルドを作成します"
	cd $(APP_DIR) && $(NPM) run build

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

deploy-rules: ## Firestore のルールとインデックスのみをデプロイします
	@echo "==> Firestore のルール / インデックスをデプロイします"
	$(FIREBASE) deploy --only firestore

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
