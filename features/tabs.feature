Feature: Tabs and filters say what they show
  It must be clear that there is more in another tab, or it looks as if actions disappear.

  Background:
    Given the app is open with these actions
      | title           | area   | due       | waiting |
      | Boka testmöte   | jobb   |           |         |
      | Boka systemmöte | jobb   | next week |         |
      | Boka resa       | privat | next week |         |
      | Få siffror      | jobb   |           | Anna    |

  Scenario: Each tab shows its own actions
    Then the screen lists "Boka testmöte"
    When I tap the tab "Kommande"
    Then the screen lists "Boka systemmöte, Boka resa"
    When I tap the tab "Väntar på"
    Then the screen lists "Få siffror"
    When I tap the tab "Nu"
    Then the screen lists "Boka testmöte"

  Scenario: The filter counts what is in the open tab
    Then the filters say "Jobb + privat 1, Jobb 1, Privat 0"
    When I tap the tab "Kommande"
    Then the filters say "Jobb + privat 2, Jobb 1, Privat 1"

  Scenario: The tabs tell how much is in the others
    Then the tabs count "Nu 1, Kommande 2, Väntar på 1"
    When I tap the filter "Privat"
    Then the tabs count "Nu 0, Kommande 1, Väntar på 0"

  Scenario: The filter applies in every tab
    When I tap the filter "Privat"
    Then the screen lists ""
    When I tap the tab "Kommande"
    Then the screen lists "Boka resa"
    When I tap the filter "Jobb + privat"
    Then the screen lists "Boka systemmöte, Boka resa"

  Scenario: A refresh stays in the same tab and filter
    When I tap the tab "Kommande"
    And I tap the filter "Jobb"
    And I refresh the page
    Then the tab "Kommande" is marked as open
    And the filter "Jobb" is marked as chosen
    And the screen lists "Boka systemmöte"

  Scenario: Opening the app again starts with everything in Now
    When I tap the tab "Kommande"
    And I tap the filter "Privat"
    And I close the app and open it again
    Then the tab "Nu" is marked as open
    And the filter "Jobb + privat" is marked as chosen
    And the screen lists "Boka testmöte"
