class Nutritionist < ApplicationRecord
  searchkick word_middle: [ :name, :service_names ],
             filterable: [ :locations, :name_sort, :has_coordinates ],
             locations: [ :coordinates ]

  has_many :services, dependent: :destroy
  has_many :appointment_requests, dependent: :destroy

  EMAIL_REGEX = URI::MailTo::EMAIL_REGEXP

  validates :name, presence: true, length: { maximum: 255 }
  validates :email,
    allow_blank: true,
    uniqueness: { case_sensitive: false },
    format: { with: EMAIL_REGEX }

  validates :title, length: { maximum: 100 }, allow_blank: true
  validates :license_number, length: { maximum: 50 }, allow_blank: true
  validates :photo_url, length: { maximum: 500 }, allow_blank: true
  validates :bio, length: { maximum: 2000 }, allow_blank: true

  before_save :normalize_email

  def self.search_import
    includes(:services)
  end

  def search_data
    coords = services.filter_map do |s|
      { lat: s.latitude.to_f, lon: s.longitude.to_f } if s.latitude && s.longitude
    end

    {
      name: name,
      name_sort: name.to_s.downcase,
      service_names: services.map(&:name),
      locations: services.map { |s| s.location.to_s.downcase },
      coordinates: coords,
      has_coordinates: coords.any?
    }
  end

  private

  def normalize_email
    self.email = email&.strip&.downcase.presence
  end
end
