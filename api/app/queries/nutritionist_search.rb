class NutritionistSearch
  DEFAULT_LOCATION = "Braga".freeze
  DEFAULT_PER_PAGE = 10
  MAX_PER_PAGE = 50
  EARTH_RADIUS_KM = 6371.0
  NAME_BOOST = 3

  attr_reader :q, :page, :per_page

  def initialize(q: nil, location: nil, page: nil, per_page: nil, lat: nil, lng: nil)
    @q = q.to_s.strip.presence
    @requested_location = location.to_s.strip.presence
    @page = normalize_page(page)
    @per_page = normalize_per_page(per_page)
    @lat = parse_coordinate(lat, 90.0)
    @lng = parse_coordinate(lng, 180.0)
  end

  def results
    compute
    @results
  end

  def location
    compute
    @location
  end

  def geo?
    !@lat.nil? && !@lng.nil?
  end

  def pagination
    compute
    {
      page: @page,
      per_page: @per_page,
      total_count: @total_count,
      total_pages: (@total_count.to_f / @per_page).ceil
    }
  end

  private

  def compute
    return if @computed

    data = geo? ? run_geo_search : run_location_search
    @total_count = data[:total_count]
    @results = serialize_records(data[:records])
    @computed = true
  end

  def run_location_search
    if @requested_location.nil?
      @location = nil
      return fetch_page(location_filter: nil)
    end

    if @requested_location.casecmp(DEFAULT_LOCATION).zero?
      @location = @requested_location
      return fetch_page(location_filter: @requested_location)
    end


    data = fetch_page(location_filter: @requested_location)
    if data[:total_count].zero?
      @location = DEFAULT_LOCATION
      fetch_page(location_filter: DEFAULT_LOCATION)
    else
      @location = @requested_location
      data
    end
  end

  def fetch_page(location_filter:)
    result = run_search(
      where: location_where(location_filter),
      order: text_order
    )
    { records: result.to_a, total_count: result.total_count }
  end

  def location_where(location_filter)
    location_filter ? { locations: location_filter.downcase } : {}
  end

  def text_order
    @q ? { _score: :desc, name_sort: :asc } : { name_sort: :asc }
  end

  def run_geo_search
    @location = nil
    result = run_search(
      where: { has_coordinates: true },
      order: geo_order
    )
    { records: result.to_a, total_count: result.total_count }
  end

  def geo_order
    {
      _geo_distance: {
        coordinates: { lat: @lat, lon: @lng },
        order: "asc",
        unit: "km"
      }
    }
  end

  def run_search(where:, order:)
    options = {
      where: where,
      order: order,
      page: @page,
      per_page: @per_page,
      includes: [ :services ],
      load: true
    }

    if @q
      Nutritionist.search(
        @q,
        fields: [ "name^#{NAME_BOOST}", "service_names" ],
        match: :word_middle,
        misspellings: { edit_distance: 1 },
        **options
      )
    else
      Nutritionist.search("*", **options)
    end
  end

  def serialize_records(records)
    records.map do |nutritionist|
      if geo?
        serialize(nutritionist, coord_services(nutritionist), distance_km: distance_km_for(nutritionist))
      else
        serialize(nutritionist, location_services(nutritionist))
      end
    end
  end

  def coord_services(nutritionist)
    nutritionist.services.select { |s| s.latitude && s.longitude }
  end

  def location_services(nutritionist)
    return nutritionist.services.to_a if @location.nil?

    nutritionist.services.select { |s| s.location.to_s.casecmp(@location).zero? }
  end

  def distance_km_for(nutritionist)
    coord_services(nutritionist)
      .map { |s| haversine_km(@lat, @lng, s.latitude.to_f, s.longitude.to_f) }
      .min
  end

  def haversine_km(lat1, lng1, lat2, lng2)
    rlat1 = to_rad(lat1)
    rlat2 = to_rad(lat2)
    dlat = to_rad(lat2 - lat1)
    dlng = to_rad(lng2 - lng1)
    a = Math.sin(dlat / 2)**2 + Math.cos(rlat1) * Math.cos(rlat2) * Math.sin(dlng / 2)**2
    EARTH_RADIUS_KM * 2 * Math.asin([ 1.0, Math.sqrt(a) ].min)
  end

  def to_rad(degrees)
    degrees * Math::PI / 180.0
  end

  def serialize(nutri, services, distance_km: nil)
    card = {
      id: nutri.id,
      name: nutri.name,
      title: nutri.title,
      license_number: nutri.license_number,
      photo_url: nutri.photo_url,
      services: (services || []).map { |s|
        {
          id: s.id,
          name: s.name,
          price_cents: s.price_cents,
          location: s.location,
          duration_minutes: s.duration_minutes
        }
      }
    }
    card[:distance_km] = distance_km.to_f.round(1) unless distance_km.nil?
    card
  end

  def normalize_page(value)
    n = value.to_i
    n < 1 ? 1 : n
  end

  def normalize_per_page(value)
    n = value.to_i
    return DEFAULT_PER_PAGE if n < 1

    [ n, MAX_PER_PAGE ].min
  end

  def parse_coordinate(value, limit)
    return nil if value.nil? || value.to_s.strip.empty?

    f = Float(value, exception: false)
    return nil if f.nil? || f < -limit || f > limit

    f
  end
end
