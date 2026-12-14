Feature: Notes, meetings and postponing on the screen
  Background:
    Given the app is open with these actions
      | title           | area | due       | meeting   |
      | Skicka offerten | jobb | last week | Styrgrupp |
      | Boka lokal      | jobb | next week | Styrgrupp |
      | Ring Bo         | jobb |           |           |

  Scenario: A note written together with the action
    When I start a new action
    And I fill in "Boka testmöte" with the note "Eva bad om det"
    And I tap "Lägg till"
    Then "Boka testmöte" has been saved with the note "Eva bad om det"
    And the note field is empty

  Scenario: A note without a title is not thrown away
    When I start a new action
    And I fill in "" with the note "Eva bad om det"
    And I tap "Klar"
    Then the form is still open and says "Skriv också vad som ska göras."
    When I close the app and open it again
    Then the note field says "Eva bad om det"

  Scenario: To a meeting and back
    When I tap the meeting "Styrgrupp"
    Then the screen lists "Skicka offerten, Boka lokal"
    And the filters say "Jobb + privat 2, Jobb 2, Privat 0"
    When I refresh the page
    Then the screen lists "Skicka offerten, Boka lokal"
    When I tap "Tillbaka"
    Then the tab "Nu" is marked as open
    And the screen lists "Skicka offerten, Ring Bo"

  Scenario: A new action on a meeting's page belongs to that meeting
    When I tap the meeting "Styrgrupp"
    And I start a new action
    Then the meeting field says "Styrgrupp"

  Scenario: Meetings can be found from the search page
    When I tap "Sök"
    Then the filters say "Jobb + privat 2, Jobb 2, Privat 0"
    When I tap the meeting "Styrgrupp 2"
    Then the screen lists "Skicka offerten, Boka lokal"

  Scenario: Only late actions can be postponed, and it can be undone
    Then "I morgon" can be tapped 1 time
    When I tap "I morgon"
    Then the screen lists "Ring Bo"
    When I tap "Ångra"
    Then the screen lists "Skicka offerten, Ring Bo"
