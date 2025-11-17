# Grafana ve Prometheus Kullanım Kılavuzu

## Grafana (http://localhost:3001)

### İlk Giriş
- **Kullanıcı adı**: `admin`
- **Şifre**: İlk girişte şifre değiştirmeniz istenir

### Ne Görmeniz Gerekir?

#### 1. Dashboard Oluşturma
Grafana'da SFNS metriklerini görüntülemek için:

1. **Sol menüden "Dashboards" → "New Dashboard"** seçin
2. **"Add visualization"** butonuna tıklayın
3. **Prometheus** data source'unu seçin
4. **Query** alanına metrik sorguları yazın:

**Örnek Sorgular:**
```
# Backend API istekleri
rate(http_requests_total[5m])

# Node CPU kullanımı
node_cpu_usage_percent

# Memory kullanımı
node_memory_usage_percent

# Network latency
node_network_latency_ms
```

#### 2. Data Source Ekleme
1. **Sol menüden "Configuration" → "Data sources"** seçin
2. **"Add data source"** butonuna tıklayın
3. **"Prometheus"** seçin
4. **URL**: `http://prometheus:9090`
5. **"Save & Test"** butonuna tıklayın

#### 3. Örnek Dashboard Panelleri
- **CPU Usage**: Node CPU kullanım grafiği
- **Memory Usage**: Bellek kullanım grafiği
- **Network Latency**: Ağ gecikmesi grafiği
- **API Requests**: Backend API istek sayısı
- **Failover Events**: Failover olayları timeline'ı

## Prometheus (http://localhost:9090)

### Ne Görmeniz Gerekir?

#### 1. Query Tab
- **Expression** alanına metrik sorguları yazın
- **Execute** butonuna tıklayın
- Sonuçlar **Table** veya **Graph** formatında görüntülenir

#### 2. Örnek Sorgular

**Tüm metrikleri listele:**
```
{__name__=~".+"}
```

**Backend API istekleri:**
```
http_requests_total
```

**Node metrikleri:**
```
node_cpu_usage_percent
node_memory_usage_percent
node_network_latency_ms
```

**Failover olayları:**
```
failover_actions_total
```

#### 3. Graph View
- **Graph** tab'ına geçin
- Zaman aralığını seçin (örn: Last 1 hour)
- Metrikleri görselleştirin

#### 4. Status → Targets
- **Status** menüsünden **Targets** seçin
- Prometheus'un scrape ettiği tüm hedefleri görün
- Her target'ın durumunu kontrol edin (UP/DOWN)

### Şu An Neden Veri Görmüyorsunuz?

1. **Backend henüz metrik export etmiyor**: Backend'de Prometheus metrik export'u eklenmemiş olabilir
2. **Node'lar henüz bağlanmadı**: Polkadot/Parachain node'ları başlatılıyor
3. **Metrikler henüz toplanmadı**: Sistem yeni başladı, birkaç dakika bekleyin

### Hızlı Test

Prometheus'da şu sorguyu deneyin:
```
up
```

Bu, tüm scrape edilen target'ların durumunu gösterir. Eğer sonuç görüyorsanız, Prometheus çalışıyor demektir.

## Önerilen Sonraki Adımlar

1. **Backend'e Prometheus metrik export ekleyin** (opsiyonel)
2. **Grafana'da pre-built dashboard'lar oluşturun**
3. **Alerting kuralları ekleyin** (Prometheus Alertmanager ile)
4. **Node metriklerini gerçek zamanlı izleyin**

## Notlar

- PostgreSQL bir web arayüzü değildir, sadece veritabanıdır
- Grafana ve Prometheus opsiyonel monitoring araçlarıdır
- Ana uygulama Frontend (http://localhost:3000) ve Backend API'dir

