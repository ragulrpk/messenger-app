package com.ctd.demo.user;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrganisationRepository extends JpaRepository<OrganisationJurisdiction, UUID> {

}
