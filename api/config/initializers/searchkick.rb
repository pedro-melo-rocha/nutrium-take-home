Searchkick.client_options[:url] = ENV.fetch("ELASTICSEARCH_URL", "http://localhost:9200")
Searchkick.timeout = 5
