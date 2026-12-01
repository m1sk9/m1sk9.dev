+++
title = "2026年の振り返り"
date = 2026-12-04
# updated =
description = "使わないノートパソコンで作った自宅インフラの紹介"
[taxonomies]
categories = ["__06__Advent Calendar"]
tags = ["infrastructure-as-code"]
[extra]
lang = "ja"
toc = true
math = true
mermaid = true
+++

この記事は [mstdn.maud.io Advent Calendar 2026](https://adventar.org/calendars/12809) 4日目の記事です．

今年の振り返り!

## はじめに

テーマは何にしようか...? って毎年悩んでいます．悩むのも疲れちゃったので今年から振り返りにでもしようかな

## インフラ

私の家には使わないノートパソコンで作った自宅インフラがあります．

![](./home-server.png)

{% caption() %}左に見えているのはおすずの写真集 (後述){% end %}

元々2025年6月頃から NEC PC-NS150GAR という LAVIE PC が s1 として稼働していました．

![](./s1-history.png)

{% caption() %}何を稼働させてたか Claude に調べてもらったら出てきた多動のようなログ{% end %}

今年から新しいサーバ機として Surface Laptop 5 が s2 として参加しました．

Surface での Linux はハードウェアが標準カーネルでは動かず linux-surface の patched kernel を使っているけど現代社会の脆弱性の波に揉まれて絶賛困っております．みんなはやるな

せっかくサーバが2台あるので Kubernetes に入門しました．s1 のスペックがそこまで良くないので [k3s という軽量な Kubernetes ディストリビューション](https://k3s.io/)[^1]を使っています．

![](./k3s-home.png)

{% caption() %}Edge&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;IoT&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;CI&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;ARM{% end %}

### 全体像

{% mermaid() %}
flowchart TB
  me(["m1sk9"])
  user(["ブラウザ"])
  discord(["Discord"])

  subgraph GH["GitHub: m1sk9/infra"]
    repo["main<br/>terraform/ ansible/ k8s/ tailscale/"]
  end

  subgraph SaaS["管理される SaaS"]
    direction TB
    hcp["HCP Terraform"]
    tsacl["Tailscale ACL<br/>policy.hujson"]

    subgraph CF["Cloudflare"]
      direction TB
      dns["DNS / WAF / Zone 設定"]
      access["Access<br/>Passkeys / GitHub IdP"]
      tunnel["Tunnel: k8s"]
      workers["Workers<br/>blog-redirect / ua-echo<br/>work-hours / leak-alert"]
      r2[("R2: infra-backup")]
    end

    subgraph BS["Better Stack"]
      direction TB
      hb["Heartbeats<br/>s1 / s2 / 各 bot"]
      mon["HTTP monitors<br/>ArgoCD / Grafana"]
      status["Status page"]
    end
  end

  subgraph Home["自宅 (Tailnet 内のみ到達可)"]
    direction TB

    subgraph S2["s2: Surface Laptop 5 / k3s server"]
      direction TB
      argocd["ArgoCD"]
      sealed["Sealed Secrets"]
      cfd["cloudflared"]
      prom["Prometheus / Grafana"]
      loki["Loki"]
      bbx["blackbox-exporter"]
      alloy2["Alloy"]
      timers2["systemd timers<br/>heartbeat / restic"]
    end

    subgraph S1["s1: NEC ノート PC / k3s agent"]
      direction TB
      bots["babyrite / chime<br/>honeypot / pythia"]
      alloy1["Alloy"]
      nodeexp["node-exporter"]
      timers1["systemd timers<br/>heartbeat / restic"]
    end
  end

  %% デプロイ経路
  me -->|"PR / merge"| repo
  repo -->|"CD: terraform apply"| hcp
  hcp --> CF
  hcp --> BS
  repo -->|"gitops-acl-action"| tsacl
  argocd -->|"main の k8s/apps/* を同期"| repo
  me -.->|"ansible-playbook<br/>手動 / Tailnet 経由"| Home

  %% クラスタ内
  S1 -->|"k3s agent 接続<br/>tcp:6443"| S2
  argocd -.->|"デプロイ"| bots
  prom -->|"scrape tcp:9100"| nodeexp
  alloy1 -->|"ログ"| loki
  alloy2 -->|"ログ"| loki
  bbx -->|"外形監視"| prom

  %% 入口
  user -->|"HTTPS"| access
  access --> tunnel
  cfd -->|"outbound 接続"| tunnel
  tunnel -.->|"argocd. / grafana."| cfd
  cfd --> argocd
  cfd --> prom

  %% 監視・通知
  timers1 -->|"push"| hb
  timers2 -->|"push"| hb
  mon -->|"Access service token"| access
  prom -->|"アラート"| discord
  bots <-->|"Gateway"| discord
  workers -->|"leak-alert: 15 分毎"| discord

  %% バックアップ
  timers1 -->|"restic 週次"| r2
  timers2 -->|"restic 週次"| r2
{% end %}

**デカすぎるな...?** 全体的に

デプロイしているものはさまざま．k3s で動かすワークロードは ArgoCD を使った DevOps を実現しています．

![](./argocd.png)

そしてデータオタクなので Grafana も導入しました

![](./grafana.png)

直近で話題になっていた JPIX (v6プラスの KDDI 系) が日本の IX なのに国内の Edge じゃなくてなぜか他国にルーティングされて，すべての通信が太平洋横断して帰ってくるという現象に遭遇してしまい，LLM との問題解決を図るため Prometheus で可視化するという遊びをしています．

<blockquote class="twitter-tweet"><p lang="ja" dir="ltr">太平洋横断してないかこれ？ https://t.co/FErINrRsgV</p>&mdash; もやしきんぐ (@myskng) <a href="https://x.com/myskng/status/2122711020779319505?ref_src=twsrc%5Etfw">November 17, 2026</a></blockquote>
<script async src="https://platform.x.com/widgets.js" charset="utf-8"></script>

ちなみにこれは解決していません．**助けて！失神する**

## OSS 保守

### LunaticChat

{{ github(repo="m1sk9/LunaticChat") }}

2013年 ucchyocean 氏が公開した Spigot 向けチャットプラグインである LunaChat の後継として開発しています． 結構頑張って整備しています． LLM 使ってるからと軽く叩かれたのはいい思い出[^2]

Java を使わずに Kotlin を採用しました．拡張関数とかいう神機能があるため...

{% code(url="https://github.com/m1sk9/LunaticChat/blob/5d85a36a101255be02d641bfb57dc787b759a038/platform-paper/src/main/kotlin/dev/m1sk9/lunaticChat/paper/common/SoundCollector.kt#L44-L70") %}
```kt
/**
 * Plays the direct message notification sound to the player.
 */
fun Player.playDirectMessageNotification() {
    playSound(SoundCollector.LUNATIC_CLEAR_SOUND)
}

/**
 * Plays the message sent sound to the player.
 */
fun Player.playMessageSendNotification() {
    playSound(SoundCollector.LUNATIC_POP_SOUND)
}

/**
 * Plays the channel join notification sound to the player.
 */
fun Player.playChannelJoinNotification() {
    playSound(SoundCollector.LUNATIC_SOFT_SOUND)
}

/**
 * Plays the channel message receive notification sound to the player.
 */
fun Player.playChannelReceiveNotification() {
    playSound(SoundCollector.LUNATIC_BELL_SOUND)
}
```
{% end %}

詳しいことは Zenn で解説しています．

[LunaChat の後継 "LunaticChat" を開発した話 - m1sk9](https://zenn.dev/m1sk9/articles/adb6c0a7fa7bd2)

### babyrite

{{ github(repo="m1sk9/babyrite") }}

最も古い保守し続けている Bot のひとつです．

[babyrite: Security Report (2026/08/02)](/posts/babyrite-security-report-260802/)

本来は Discord のメッセージリンクを埋め込みに表示し展開する Bot ですが，今年は GitHub の PermaLink に対応しました．

エンジニアが集まっているサーバーで便利なのでぜひ．

![](./babyrite.png)

### Pythia

{{ github(repo="m1sk9/Pythia") }}

Discord と LLM API をつなぐ Bot です．今年元々あった Org から引き継ぎメンテナンスを再開しました．

![](./pythia.png)

時間がなくて最近は開発を進めることができていませんが，今後メモリ機能などを入れたいと考えている...

### chime

{{ github(repo="m1sk9/chime") }}

TOML のスケジュールで Discord webhook にリマインドを送る常駐プロセスです．

本来はリマインダーの機能だけでしたが，いつしかステータスページ監視から RSS フィード購読機能までつきました．無計画良くないね...

## Firefox

今年は Firefox へのコントリビュート活動を開始しました．あまりできていないけど...

![](./firefox.png)

[コメント修正など細々したもの](https://bugzilla.mozilla.org/show_bug.cgi?id=2072520) だけですが，コントリビュートしてみてわかるのは Firefox エコシステムの広大さです．ほんとレビューツールひとつ取っても便利．[まあ中身 PHP だからあの魔の日1週間止まってたけど](https://ja.wikipedia.org/wiki/PHP2Shell)

[Firefox 158.0 のパッチノート](https://www.firefox.com/en-US/firefox/158.0/releasenotes/) に名前が載っています．来年はもっとコントリビュートしたいわね．

![](./firefox-patchnote.png)

## ショッピング

### PC アップグレード

今年3月には自作PCのアップグレードを行いました．さすがに GTX 1660 Super を現代で使うのは無理．古墳時代なら行けるんじゃないか.

今回アップグレードしたのは

- CPU
- GPU
- メモリ

です．FF14 の新拡張も来るし 16GB だとキツいという判断です．

#### Ryzen 7 5700X

{{ figure(src="https://m.media-amazon.com/images/I/417txOH6hML._AC_UF1000,1000_QL80_.jpg", alt="Ryzen 7 5700X", width=300) }}

Ryzen 5 7500F でも良かったんだけど将来的な面も考えて 5700X をチョイス．

メルカリで2万3000円ほど．今新品は3万円ほど．[FF14 は推奨スペックが i7-9700 以上なので](https://jp.finalfantasyxiv.com/system_requirements/#windows)十分すぎたかな...

#### MSI GeForce RTX 3070Ti

{{ figure(src="https://m.media-amazon.com/images/I/81EZAFmeaGS.jpg", alt="MSI GeForce RTX 3070Ti", width=300) }}

メルカリで4万円ほど．新品で13万円．ばかじゃない?w

あまりにデカすぎてマザボから折れそうで怖かったですが，大丈夫でした．

### FRUITS ZIPPER 4th Anniversary写真集『SYNERGY』

{{ figure(src="./fz-synergy.jpeg", alt="SYNERGY", width=400) }}

{% caption() %}中身は撮れないけど全て美しかったです{% end %}

一番最初の画像にチラッと映り込んでいた写真集です．今年に入ってからアイドルを聞くようになり FRUITS ZIPPER を聞いています.

飾る場所ちゃんとしたいな... s1 / s2 の横に置くのはやめたい...

### FINAL FANTASY XIV『白銀のワンダラー』特別装丁コレクターズBOX

{{ figure(src="https://store.jp.square-enix.com/img/goods/L/MWFF141118_001.jpg", alt="特別装丁コレクターズBOX", width=500) }}

買うつもりはなかったんだけど買っちゃいました．

最近の私の投稿を見ている人ならご存知だと思いますが，最近最新に追いつきました




[^1]: Rancher (現 SUSE) が作ってるやつ
[^2]: LLM 大賛成派なので何も悪いとも思っていない
