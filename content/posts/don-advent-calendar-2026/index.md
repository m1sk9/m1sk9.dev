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

{% caption() %}Edge&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;IoT&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;CI&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;ARM{% end %}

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

[コメント修正など細々したもの](https://bugzilla.mozilla.org/show_bug.cgi?id=2072520) だけですが，コントリビュートしてみてわかるのは Firefox エコシステムの広大さです．ほんとレビューツールひとつ取っても便利．[まあ中身 PHP だからあの魔の日1週間止まってたけど](https://ja.wikipedia.org/wiki/PHP2Shell)...

[Firefox 158.0 のパッチノート](https://www.firefox.com/en-US/firefox/158.0/releasenotes/) に名前が載っています．来年はもっとコントリビュートしたいわね．

![](./firefox-patchnote.png)

## ショッピング

まとめようと思ったけどそんな買い物していないことに気づいた．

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

買うつもりはなかったんだけど買っちゃいました．このリーパーのフィギュア目的．マジでカッコいいんよな．

去年2月に始めてから現行最新に追いつきました．黄金の感想? 聞くな [^3]

<blockquote class="mastodon-embed" data-embed-url="https://mstdn.maud.io/@m1sk9/117653324771421970/embed" style="background: #FCF8FF; border-radius: 8px; border: 1px solid #C9C4DA; margin: 0; max-width: 540px; min-width: 270px; overflow: hidden; padding: 0;"> <a href="https://mstdn.maud.io/@m1sk9/117653324771421970" target="_blank" style="align-items: center; color: #1C1A25; display: flex; flex-direction: column; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', Roboto, sans-serif; font-size: 14px; justify-content: center; letter-spacing: 0.25px; line-height: 20px; padding: 24px; text-decoration: none;"> <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="32" height="32" viewBox="0 0 79 75"><path d="M63 45.3v-20c0-4.1-1-7.3-3.2-9.7-2.1-2.4-5-3.7-8.5-3.7-4.1 0-7.2 1.6-9.3 4.7l-2 3.3-2-3.3c-2-3.1-5.1-4.7-9.2-4.7-3.5 0-6.4 1.3-8.6 3.7-2.1 2.4-3.1 5.6-3.1 9.7v20h8V25.9c0-4.1 1.7-6.2 5.2-6.2 3.8 0 5.8 2.5 5.8 7.4V37.7H44V27.1c0-4.9 1.9-7.4 5.8-7.4 3.5 0 5.2 2.1 5.2 6.2V45.3h8ZM74.7 16.6c.6 6 .1 15.7.1 17.3 0 .5-.1 4.8-.1 5.3-.7 11.5-8 16-15.6 17.5-.1 0-.2 0-.3 0-4.9 1-10 1.2-14.9 1.4-1.2 0-2.4 0-3.6 0-4.8 0-9.7-.6-14.4-1.7-.1 0-.1 0-.1 0s-.1 0-.1 0 0 .1 0 .1 0 0 0 0c.1 1.6.4 3.1 1 4.5.6 1.7 2.9 5.7 11.4 5.7 5 0 9.9-.6 14.8-1.7 0 0 0 0 0 0 .1 0 .1 0 .1 0 0 .1 0 .1 0 .1.1 0 .1 0 .1.1v5.6s0 .1-.1.1c0 0 0 0 0 .1-1.6 1.1-3.7 1.7-5.6 2.3-.8.3-1.6.5-2.4.7-7.5 1.7-15.4 1.3-22.7-1.2-6.8-2.4-13.8-8.2-15.5-15.2-.9-3.8-1.6-7.6-1.9-11.5-.6-5.8-.6-11.7-.8-17.5C3.9 24.5 4 20 4.9 16 6.7 7.9 14.1 2.2 22.3 1c1.4-.2 4.1-1 16.5-1h.1C51.4 0 56.7.8 58.1 1c8.4 1.2 15.5 7.5 16.6 15.6Z" fill="currentColor"/></svg> <div style="color: #787588; margin-top: 16px;">Post by @m1sk9@mstdn.maud.io</div> <div style="font-weight: bold;">View on Mastodon</div> </a> </blockquote> <script data-allowed-prefixes="https://mstdn.maud.io/" async src="https://mstdn.maud.io/embed.js"></script>

発送は2月なのでまだ届いていない．届いたらどこに飾ろうかな

FF14 はゲーム内の SS 機能がとんでもなく高機能なので撮るのがとんでもなく楽しい．皆さんもやりましょう

![](./ffxiv.jpg)

<br />

<blockquote class="mastodon-embed" data-embed-url="https://mstdn.maud.io/@m1sk9/117690054793757547/embed" style="background: #FCF8FF; border-radius: 8px; border: 1px solid #C9C4DA; margin: 0; max-width: 540px; min-width: 270px; overflow: hidden; padding: 0;"> <a href="https://mstdn.maud.io/@m1sk9/117690054793757547" target="_blank" style="align-items: center; color: #1C1A25; display: flex; flex-direction: column; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Oxygen, Ubuntu, Cantarell, 'Fira Sans', 'Droid Sans', 'Helvetica Neue', Roboto, sans-serif; font-size: 14px; justify-content: center; letter-spacing: 0.25px; line-height: 20px; padding: 24px; text-decoration: none;"> <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="32" height="32" viewBox="0 0 79 75"><path d="M63 45.3v-20c0-4.1-1-7.3-3.2-9.7-2.1-2.4-5-3.7-8.5-3.7-4.1 0-7.2 1.6-9.3 4.7l-2 3.3-2-3.3c-2-3.1-5.1-4.7-9.2-4.7-3.5 0-6.4 1.3-8.6 3.7-2.1 2.4-3.1 5.6-3.1 9.7v20h8V25.9c0-4.1 1.7-6.2 5.2-6.2 3.8 0 5.8 2.5 5.8 7.4V37.7H44V27.1c0-4.9 1.9-7.4 5.8-7.4 3.5 0 5.2 2.1 5.2 6.2V45.3h8ZM74.7 16.6c.6 6 .1 15.7.1 17.3 0 .5-.1 4.8-.1 5.3-.7 11.5-8 16-15.6 17.5-.1 0-.2 0-.3 0-4.9 1-10 1.2-14.9 1.4-1.2 0-2.4 0-3.6 0-4.8 0-9.7-.6-14.4-1.7-.1 0-.1 0-.1 0s-.1 0-.1 0 0 .1 0 .1 0 0 0 0c.1 1.6.4 3.1 1 4.5.6 1.7 2.9 5.7 11.4 5.7 5 0 9.9-.6 14.8-1.7 0 0 0 0 0 0 .1 0 .1 0 .1 0 0 .1 0 .1 0 .1.1 0 .1 0 .1.1v5.6s0 .1-.1.1c0 0 0 0 0 .1-1.6 1.1-3.7 1.7-5.6 2.3-.8.3-1.6.5-2.4.7-7.5 1.7-15.4 1.3-22.7-1.2-6.8-2.4-13.8-8.2-15.5-15.2-.9-3.8-1.6-7.6-1.9-11.5-.6-5.8-.6-11.7-.8-17.5C3.9 24.5 4 20 4.9 16 6.7 7.9 14.1 2.2 22.3 1c1.4-.2 4.1-1 16.5-1h.1C51.4 0 56.7.8 58.1 1c8.4 1.2 15.5 7.5 16.6 15.6Z" fill="currentColor"/></svg> <div style="color: #787588; margin-top: 16px;">Post by @m1sk9@mstdn.maud.io</div> <div style="font-weight: bold;">View on Mastodon</div> </a> </blockquote> <script data-allowed-prefixes="https://mstdn.maud.io/" async src="https://mstdn.maud.io/embed.js"></script>

## 音楽

~~Claude に統計とプレイリストを作ってもらったのでそれを参考に今年一番聞いた曲を紹介します~~

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/playlist/0f1yu1mpAzKrFuNgCxbZAr?utm_source=generator&si=9ae52853adfe4bd4" width="100%" height="352" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

これを書いている途中で Spotify Wrapped が公開されてしまった

### Full Moon Full Life

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/55zJIPPOOaGmbopL6y78HV?utm_source=generator&si=be0a09c6a6244c3a" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

P3R の主題歌です 

最初のウォークマンもそうだけどゲーム内の時代背景が2009年なのでガラケーが出てくるんですよ．これがエモってやつ?

![](./p3r.png)

オープニングムービーマジでいいので全人類見てください

<iframe width="560" height="315" src="https://www.youtube.com/embed/KhciEq8JvAs?si=X3J9OzEe3q0x2jt9" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>

### It's Going Down Now

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/7ANv9zA5z0Nssv7GedrvV6?utm_source=generator&si=53e4f48fb9e94ae5" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

再び P3R から

先制攻撃が成功するとこの曲がかかるんですが HIPHOP の曲調でめっちゃ好き．なんでアトラスの OST は全部おしゃれなの？

2025年アメリカでもっとも聞かれた曲らしい．どういうことなの

<blockquote class="twitter-tweet"><p lang="ja" dir="ltr">#Spotifyまとめ 2025にてアトラスサウンドチームと『It's Going Down Now』がランクインいたしました🎉

皆様いつもお聴きいただきありがとうございます！

@SpotifyJP
#Spotify
#SpotifyWrapped https://t.co/ajUBgz8e6Z</p>&mdash; ATLUS GAME MUSIC (@ATLUS_Gamemusic) <a href="https://x.com/ATLUS_Gamemusic/status/1996762852481552578?ref_src=twsrc%5Etfw">December 5, 2025</a></blockquote>
<script async src="https://platform.x.com/widgets.js" charset="utf-8"></script>

### Ma Meilleure Ennemie

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/1ZHvGQZNz6HLbxhAtu7pin" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

皆さん Arcane 見ましたか? 見てない? 損してるので2026年終えないでください

{{ figure(src="https://m.media-amazon.com/images/M/MV5BYjA2NzhlMDItNWRmZC00MzRjLWE3ZjAtZjBlZDAwOWY2ODdjXkEyXkFqcGc@._V1_.jpg", alt="Arcane", width=300) }}

Riot のゲームでいうと私は VALORANT なので，League of Legends はすこししかやったことがないんですが，そんな自分も見入ってしまった作品なのでぜひ見てほしいです．というか映像が素晴らしく綺麗でキャラクターも魅力．

<iframe width="560" height="315" src="https://www.youtube.com/embed/j-RpvIuazmc?si=P6frnSvE8v7L2eJd" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>

Ma Meilleure Ennemie はフランス語で「私の一番の敵」「私にとって最大の敵」という意味です．作品を見たら意味がわかると思う

### GO GHOST

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/54kwD19pq6ea4yGiiX84QB" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

冗談抜きで日本の中で一番かっこいいバンドだと思っている．攻殻機動隊は見たことがないので来年みたいと思っている

### HALO

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/35wZiQV2QPEEGjyh6XScaz" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

GQuuuuuuX 見ましたか? 見てない? 損してるので2026年終えないでください

ノーメロのすべてが詰まった曲だと思ってる．ツミキのホップスとみきまりの唯一無二の声

これが挿入歌という事実．何？

### ぱーすとめいみー

<iframe data-testid="embed-iframe" style="border-radius:12px" src="https://open.spotify.com/embed/track/04xmeF1QMj9VBdxBYoGh7I" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>

私が好きなアイドルのソロ曲です 聞いてください

<iframe width="560" height="315" src="https://www.youtube.com/embed/WMFQMePuO-o?si=O1krCvBRc5sa3ew3" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>

## まとめ

この記事を書いている12月2日の23時にちょうど Spotify Wrapped 2026 が公開されてしまってかなりタイミングが悪かった

(年まとめのプレイリストと Spotify API で取得した曲リストがだいぶズレていてよくわからないですが，集計方法が多分違うんだと思う)

![](./spotify.jpg)

{% caption() %}今年で977時間聞いていた{% end %}

来年はもっと有益な買い物をしたいと考えています．今年は衝動買いが多かった気がする

そんなこんなで雑に書き出しましたが，これで今年のまとめとしたいと思います．それでは．

[^1]: Rancher (現 SUSE) が作ってるやつ
[^2]: LLM 大賛成派なので何も悪いとも思っていない
[^3]: はっきり言うと嫌い
