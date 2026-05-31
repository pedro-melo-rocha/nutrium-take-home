require "rails_helper"

RSpec.describe NutritionistSearch, :search do
  let!(:mary) do
    n = create(:nutritionist, name: "Mary Jane")
    create(:service, nutritionist: n, name: "Sports Nutrition", location: "Braga")
    n
  end
  let!(:joao) do
    n = create(:nutritionist, name: "João Ferreira")
    create(:service, nutritionist: n, name: "Nutrição Desportiva", location: "Braga")
    n
  end

  def names_for(**opts)
    Nutritionist.reindex(refresh: true)
    described_class.new(**opts).results.map { |r| r[:name] }
  end

  describe "typo tolerance (fuzzy matching)" do
    it "finds a name despite a transposed-letter typo" do
      expect(names_for(q: "Mray Jane")).to include("Mary Jane")
    end

    it "finds a name despite a single-letter misspelling" do
      expect(names_for(q: "marry")).to include("Mary Jane")
    end
  end

  describe "accent folding" do
    it "matches an accented name from an unaccented query" do
      expect(names_for(q: "joao")).to include("João Ferreira")
    end

    it "matches an accented service name from an unaccented query" do
      expect(names_for(q: "nutricao")).to include("João Ferreira")
    end
  end

  describe "partial / prefix matching (word_middle)" do
    it "matches on a prefix of the name" do
      expect(names_for(q: "Mar")).to include("Mary Jane")
    end
  end

  describe "relevance ranking" do
    it "ranks a name match above a service-name match for the same term" do
      by_name = create(:nutritionist, name: "Nutrition Pro")
      create(:service, nutritionist: by_name, name: "Initial Consultation", location: "Braga")

      ranked = names_for(q: "nutrition")
      expect(ranked.first).to eq("Nutrition Pro")
      expect(ranked).to include("Mary Jane")
    end
  end
end
