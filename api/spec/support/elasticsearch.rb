module ElasticsearchHelper
  def self.reachable?
    Searchkick.client.ping
  rescue StandardError
    false
  end

  def reindex_search!
    Nutritionist.reindex(refresh: true)
  end
end

RSpec.configure do |config|
  config.include ElasticsearchHelper, :search

  config.before(:suite) do
    Searchkick.disable_callbacks
  end

  config.before(:each, :search) do
    unless ElasticsearchHelper.reachable?
      skip "Elasticsearch not reachable at #{Searchkick.client_options[:url]} — start it (docker compose up elasticsearch) to run search specs"
    end
  end
end
