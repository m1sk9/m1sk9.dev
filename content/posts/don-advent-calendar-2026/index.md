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

[^1]: Rancher (現 SUSE) が作ってるやつ
